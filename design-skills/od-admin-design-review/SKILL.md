---
name: od-admin-design-review
description: '交付前的设计自检清单：层级、对齐、对比度、状态覆盖。'
metadata:
  upstream: 'https://github.com/nexu-io/open-design/blob/7a50edc86d8bfc64dd702b3ebf33b438c4c22ac5/skills/design-review/SKILL.md'
  license: Apache-2.0
---

# design-review

> Curated from Garry Tan (gstack).

## What it does

Designer Who Codes: visual audit then fixes with atomic commits and before/after screenshots. Useful for tightening shipped UI before launch.

## Source

- Upstream: https://github.com/garrytan/gstack
- Category: `creative-direction`

## How to use

This catalogue entry advertises the skill in OpenDesign so the agent
discovers it during planning. To run the full upstream workflow with
its original assets, scripts, and references, install the upstream
bundle into your active agent's skills directory:

```bash
# Inspect the upstream README for exact paths
open https://github.com/garrytan/gstack
```

Then ask the agent to invoke this skill by name (`design-review`) or with
one of the trigger phrases listed in this skill's frontmatter.
