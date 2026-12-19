# Why I’m building Collex

I started programming when I was six. I’ve been doing it for more than forty years,
thirty of them professionally. I’m a software architect, and Collex is a personal
project where I get to explore a problem I’m still learning how to solve.

**How do I keep track of complex dependencies when several coding agents are
changing the same system and each sees only part of it?**

## Why a game

In a game I can feel the consequences of a change that looks harmless in a diff.
Suppose K-04 can stand still twice as long near alert enemies before Entropy
rises. How would that affect the loot a player finds?

The simulation calls Entropy `friction`. It influences the chance that an enemy
becomes an elite and the odds of finding the rarest gear. A change to a timer can
alter both, even if nobody touches the loot code. An import graph can tell me
which modules depend on one another. It takes an understanding of the game to
ask the question about loot in the first place.

I want to see whether an agent can discover that connection, predict the effect
before editing, and use the same seed and inputs to test its prediction.

## What I bring to it

My background is in behaviour-driven development, domain-driven design and
distributed systems, including microservices, event-driven architecture, CQRS
and event sourcing. I’m deliberately selective about what I bring into Collex.

I use scenarios to describe behaviour and domain language to make the rules
recognisable across the codebase. Commands enter the simulation. Events describe
what happened. The HUD gets a projection of the state it needs. A deterministic
simulation lets me replay a sequence of inputs without storing every event.

The game runs locally in one browser. The work of building it has many of the
coordination problems I know from distributed systems. Agents work concurrently,
act on stale information and finish their sessions with knowledge the next agent
may never receive.

## Why I invest in the toolchain early

I’ve learned what happens when I leave this until later. Each agent makes a
reasonable local decision. A few sessions later, I have three ways to solve the
same problem and no record of why any of them exists.

OpenSpec records the behaviour I intend. Beads tracks who owns the work and what
depends on it. Architecture tests enforce boundaries. Git records what actually
changed. I’m interested in where those accounts disagree and whether the tools
can surface that disagreement while a decision is still cheap to revisit.

My test for the toolchain is what happens when a new agent picks up a change
without the conversation that led to it. Can it explain what will be affected,
what should stay untouched and how it will know if it was wrong?

I want to learn how much architectural judgment I can turn into executable
checks, how much I can delegate to an agent and where I still need to decide
for myself.

Once I’ve decided that rendering must never change game state, I want the
toolchain to catch violations. I’d like the agent to trace the consequences of
changing the timer. And I want to play the game to decide whether standing still
feels like an act of defiance or just a good way to farm rare gear.
