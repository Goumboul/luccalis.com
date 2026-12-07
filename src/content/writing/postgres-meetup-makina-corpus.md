---
title: "Restoring 55 TB: notes from the Toulouse Postgres meetup"
description: "The TLSPUG meetup at Makina Corpus, where we went through the matrix.org outage post-mortem."
date: 2026-12-01
kind: note
tags: [postgres, backup, events, toulouse]
---

Last Tuesday I went to the Toulouse PostgreSQL User Group (TLSPUG) meetup, hosted by Makina Corpus.

The main talk was about the matrix.org post-mortem. In September 2025, matrix.org was down for about 24 hours. It all started with a simple maintenance job: adding disk space to the database.

Here's what happened, roughly. The primary goes down, so they switch to the secondary. Then, while trying to repair the primary, they lose the secondary too. No node left. The only way out is to restore from the offsite backup, and that's around 55 TB to bring back.

What I keep from it, if you want to restore fast:

- Know your real RTO, and count the WAL replay in it.
- Take frequent incremental backups. They restore faster than a long WAL replay.
- Keep local snapshots, for when the problem is a human mistake.
- A healthy secondary can be used to rebuild the other node, so you don't have to pull everything from offsite.
- A lighter database restores faster, so it's worth cleaning up bloat (with pg_repack for example).

Having backups is good. Knowing how long it takes to come back from them is a different thing, and I think that's the real lesson.

There was also a talk by Philippe Viegas about pgvector and storing vector data in Postgres, and Jean-Christophe Arnu did a recap of what happened around Postgres since the last session.

Thanks to Makina Corpus for hosting, and to the speakers and the TLSPUG organisers. See you at the next one.
