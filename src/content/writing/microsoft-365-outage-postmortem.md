---
title: "A bug that slept for 4 months: the Microsoft 365 outage"
description: "My notes on the November 2026 Microsoft 365 outage: a lock contention bug from July, a Teams failover, and servers that kept falling when they came back."
date: 2026-12-11
kind: note
tags: [postmortem, outage, postgres]
---

On November 12, Outlook went down for almost a full day, all over the world. The cause was a bug that had been sitting in Microsoft's servers since July, and nobody had noticed it.

I'm starting a series where I read post-mortems and try to explain them simply. This is the first one. I picked it because, even if it's not a database outage, almost everything that went wrong also exists in Postgres.

## What happened, roughly

Here's the short version. All times are UTC.

- **July 2026:** Microsoft rolls out an update to its "gateway" servers. These are the servers every Outlook or Teams connection goes through first. The update has a bug, but nothing happens for more than three months.
- **November 11:** an unrelated problem takes about 14% of the gateway capacity offline.
- **November 12, 01:07:** Teams traffic is automatically moved onto the gateways that already handle Exchange, the email service.
- **November 12, 16:20:** US traffic reaches its daily peak. The bug wakes up and the gateways stop responding.
- **In about 2 hours:** the outage spreads across the whole global fleet.
- **November 13, 07:20:** the fix starts rolling out.
- **November 13, 16:10:** it's over. 23 hours and 50 minutes in total.

At the worst moment, more than 80% of the gateway servers in North America were not responding. No email was lost, and it wasn't an attack.

## Three things on the same day

What I find interesting is that none of the three causes would have been enough on its own.

1. A bug that only shows up under heavy load.
2. Less capacity than usual.
3. Extra traffic from Teams, landing on servers that were already busy.

Each one is pretty normal. A bit of capacity missing happens all the time. Failovers happen all the time. The outage comes from them meeting on the same day.

## The bug: lock contention

The bug was a lock contention problem. The simplest way I found to picture it: 50 people trying to go through the same door at the same time. Nobody is doing anything wrong, but everyone spends their time waiting for the others.

On the servers, internal processes were waiting on each other to access the same resource. CPU and memory got used up just by waiting, and the servers stopped answering.

The part I didn't expect: Microsoft's tests never caught it, because the test labs used older machines with fewer CPU cores. The problem is much worse on recent servers with a lot of cores, which are the ones used in production. More cores means more processes fighting for the same lock.

## The domino effect

When a server fell, its traffic was sent to the other servers. They got more load, hit the same bug, and fell too. Microsoft splits its infrastructure by region to stop this kind of spread, but that also failed, because of another problem they didn't detail.

Teams, SharePoint and OneDrive were able to move to other gateways and came back after a few hours. Exchange is too big to move, so email stayed down the longest.

## Why it took so long to fix

This is the part I keep thinking about.

- **Rolling back didn't help.** The bug came from July. Undoing the recent changes or turning off a feature flag changed nothing.
- **Finding the cause took time.** About 15 hours to identify the problem, then about 15 more before the fix started rolling out.
- **Servers fell again when they came back.** A server that restarted got hit by all the traffic that was waiting, triggered the bug again, and went down again. People call this a "thundering herd".
- **They had to fix servers one by one.** Remove the traffic, restart, patch, restart, put it back. In a region, they had to take 50% or more of the servers out, patch them, then give the traffic back slowly.

## Why I care, as someone learning Postgres

Almost every piece of this story has a Postgres version.

- **Lock contention.** Postgres has its own internal locks, and when many connections need the same one at the same time, they queue up. Like at Microsoft, it can get worse on machines with more cores and more connections.
- **The thundering herd is a connection storm.** When a database comes back after a crash or a failover, every app reconnects at the same time. Postgres uses one process per connection, so a few hundred connections arriving at once can take it down again. This is one of the main reasons to put a pooler like PgBouncer in front of it.
- **A failover onto a server that's already full.** It's the same as promoting a replica that doesn't have the capacity to take all the traffic of the primary.
- **Testing on the wrong hardware.** A benchmark on my laptop says nothing about what happens on a 64-core server with real traffic.

## What I keep from it

- Big outages rarely have one cause. They come from several normal things happening at the same time.
- A bug can sleep for months. Rolling back only protects you from recent changes.
- Bringing a server back is not enough. You also need to bring the traffic back slowly.

Microsoft's full report is only available in the Microsoft 365 admin center. I wrote this from the summary Charles Lamanna, an executive VP at Microsoft, shared on X, and from articles that went through the preliminary and final reports. If I got something wrong, tell me and I'll fix it.
