---
title: I built a small SQLite clone in C
description: What I learned writing a database from scratch, and what I want to add next.
date: 2026-12-14
kind: deep-dive
tags: [databases, c, sqlite, b-tree]
draft: true
---

I use databases every day, but until now I had never looked at what happens under the SELECT. So I built a tiny one in C, from scratch.

I followed Let's Build a Simple Database, a tutorial that rebuilds a very small SQLite. Eren told me about it, he did the same project before me. I didn't want to copy the code, so I wrote everything with my own names and split it into modules (REPL, query, table, pager, B-tree).

The code is here: github.com/Goumboul/sqlite-clone-c.

## What it does

Not much, on purpose. There is one table with three columns (id, username, email), and two commands: insert and select.

```
$ ./db mydb.db
db > insert 1 lucca lucca@example.com
Executed.
db > insert 2 eren eren@example.com
Executed.
db > select
(1, lucca, lucca@example.com)
(2, eren, eren@example.com)
Executed.
```

The data is saved in a file. If you close the program and open it again, your rows are still there. That sounds normal, but making it work was most of the project.

## Everything is a page

This is the first thing that clicked for me. The database never reads "a row" from the disk. It reads pages of 4096 bytes, and each page holds one node of a tree.

The part that does this is the pager. When the code asks for page 3, the pager checks if it's already in memory. If not, it reads it from the file. When you exit, it writes the pages back.

I also had to place every byte by hand. A row is 293 bytes: 4 for the id, 33 for the username and 256 for the email. A leaf node has a 14 byte header, then cells of key + row. If you do the math, 13 rows fit in one leaf. You can see all of this with the .constants command:

```
db > .constants
ROW_SIZE: 293
COMMON_NODE_HEADER_SIZE: 6
LEAF_NODE_HEADER_SIZE: 14
LEAF_NODE_CELL_SIZE: 297
LEAF_NODE_SPACE_FOR_CELLS: 4082
LEAF_NODE_MAX_CELLS: 13
```

No C structs, only offsets and memcpy. It's ugly at first, but it's exactly how the file looks on disk, and I think that's why real databases do it this way.

## The B-tree

The rows are stored in a B+ tree, sorted by id. Leaves hold the rows. Internal nodes only hold keys, to know which way to go.

When a leaf is full (13 rows) and you insert a 14th one, the leaf splits in two, and a new parent node is created above them. Here is what it looks like after 14 inserts, with the .btree command:

```
db > .btree
Tree:
- internal (size 1)
  - leaf (size 7)
    - 1
    - 2
    ...
    - 7
  - key 7
  - leaf (size 7)
    - 8
    - 9
    ...
    - 14
```

The hard part is not the leaf split, it's what comes after. The parent gets a new key, and if the parent is full, it has to split too. Then its parent gets a new key, and so on, until sometimes the root splits and the tree grows one level. Every node also keeps a pointer to its parent, and after a split all these pointers have to be updated.

To make these splits easy to test, internal nodes are capped at 3 keys. With real pages they could hold hundreds, and I would need thousands of inserts to see a single split.

Two other things I liked:

Search is a binary search, in each node, from the root down to the right leaf.

Leaves are linked to the next one. So select doesn't walk the whole tree, it goes to the first leaf and follows the links.

## Testing from the outside

The tests are written in RSpec. They start the binary, send commands through stdin and check what it prints. They cover persistence, strings that are too long, duplicate keys, negative ids, and the shape of the tree after many inserts.

Since the tests only look at what the program prints, they don't care how the code is organized inside. So I could move things around between modules and still know right away if I broke something.

## What it can't do

It's a learning project, not a real database:

- one hardcoded table
- no WHERE, no UPDATE, no DELETE
- at most 100 pages (about 400 KB)
- no transactions and no journal: if it crashes before .exit, you can lose data

## What's next

I want to keep working on it, and write about each step here. The plan:

- Make psql connect to it. This is the big one. Postgres clients talk to the server with a protocol called the wire protocol. If my database speaks a small part of it, I could open psql, type select and get my rows back. I'll have to learn how this protocol works, message by message.
- WHERE id = ... that uses the tree, instead of reading every row.
- DELETE, with nodes that merge when they get too empty. I suspect it's harder than the split.
- A rollback journal, so a crash doesn't break the file.

If you have advice on the wire protocol, or a good resource, I'd love to hear it.
