# Triage Labels

The skills speak in terms of seven canonical triage roles: two category roles and five
state roles. This file maps those roles to the label strings in Linear. The labels are
workspace labels, so every team shares them.

| Label in supermatt | Label in Linear   | Meaning                                  |
| ------------------ | ----------------- | ---------------------------------------- |
| `bug`              | `Bug`             | Something is broken                      |
| `enhancement`      | `Feature`         | New feature or improvement               |
| `needs-triage`     | `needs-triage`    | Maintainer needs to evaluate this issue  |
| `needs-info`       | `needs-info`      | Waiting on reporter for more information |
| `ready-for-agent`  | `ready-for-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human`  | `ready-for-human` | Requires human implementation            |
| `wontfix`          | `wontfix`         | Will not be actioned                     |

For `enhancement`, use `Improvement` instead of `Feature` when the issue makes something
that exists better rather than adding something new.

When a skill mentions a role (for example "apply the `ready-for-agent` triage label"),
use the matching label from this table.
