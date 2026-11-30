# Triage labels

The skills speak in terms of five canonical triage roles. This file maps those roles to
the label strings in Linear. The labels are workspace labels, so every team shares them.

| Label in mattpocock/skills | Label in Linear   | Meaning                                  |
| -------------------------- | ----------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`    | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`      | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human` | Requires human implementation            |
| `wontfix`                  | `wontfix`         | Will not be actioned                     |

The two category roles map to labels that already exist in Linear:

| Role          | Label in Linear                                          |
| ------------- | -------------------------------------------------------- |
| `bug`         | `Bug`                                                    |
| `enhancement` | `Feature` (something new) or `Improvement` (made better) |

When a skill mentions a role (for example "apply the AFK-ready triage label"), use the
matching label from these tables.
