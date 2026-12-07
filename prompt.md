I need to develop odin language programming skill

Currently this project have meta routing skill and needs to develop a complementary

I need you to use planning tool based on this branch name

This is long running task that would be iterated across multiple sessions

What odin skills should exists:
Skill that would contain all basic information about odin syntax
Skill that would contain all about optimizations
Skill for each basic odin package : math, mem, log, fmt, etc.
Skill about directives
Skill about attributes
Skill for vendor:sdl3
Skill for testing

Also I added tool that would call odin cli commands at .pi/agent/extensions . Take in context

Use odin cli tools to traverse across packages

https://odin-lang.org/spec/grammar/ - here's odin EBNF grammar. It can be converted into GBNF and used somehow. Research that

https://github.com/odin-lang/odin-lang.org/tree/master/content/docs - root of all doc files from official site. Ignore odin-book.md

https://github.com/odin-lang/Odin/tree/master/examples - official examples
https://raw.githubusercontent.com/odin-lang/Odin/refs/heads/master/examples/demo/demo.odin - demo file with odin syntax


Do not my personal project directories as a source of truth, only official odin sources like package registry, documentation, official github repo examples

Distribution is made by making symlinks to .pi/agent/skills directory
Original files stay in this project

Provide install and uninstall bash scripts that would scaffold it.

Because I will switch between branches, structure would change so I need a comfortable solution 

Whenever possible, create artifacts so you would be able to catch up between sessions.
