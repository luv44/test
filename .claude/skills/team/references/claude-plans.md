# Claude Plans And Team Settings: The Exact Clicks

Checked against Anthropic's own pages on 2026-11-13. Prices change; read https://claude.com/pricing again before quoting one.

## What Each Person Needs

Every person who uses this needs Claude Code, which comes with every paid plan and not with the free one.

| Plan | Price On 2026-11-13 | Fits When |
|---|---|---|
| Pro, one per person | $20 a month, or $17 a month billed yearly ($200 up front) | Each person pays or is reimbursed. Works with any email address |
| Team, Standard seat | $25 a seat a month, or $20 a seat a month billed yearly. 2 to 150 people | The company pays one bill, and the owner sets limits for everyone |
| Team, Premium seat | $125 a seat a month, or $100 billed yearly. 5 times the use of a Standard seat | Someone who uses Claude all day |

The Team plan includes Claude Code, central billing, admin controls for connectors, and organization wide skills. To start one, the creator needs a business email address (not Gmail, Yahoo or Hotmail), every member needs an email on one of the company's allowed domains, and there must be at least two members.

Sources: https://claude.com/pricing and https://support.claude.com/en/articles/9267247

## Start A Team Plan

1. Go to claude.ai/login and sign in with the work email.
2. Follow the prompts and pick the Team plan. Someone who already pays for Pro on that email can go to claude.ai/upgrade instead.

Source: https://support.claude.com/en/articles/9267247

## Invite Someone

1. Go to **Organization settings**, then **Members**, and click **Add member**.
2. Type their work email.
3. Pick the seat type and their role.
4. Click **Add members**. They get an email invitation.

Source: Anthropic's help page "Manage members on Team and Enterprise plans", on support.claude.com

## Turn On A Connection For The Team

On a Team plan, nobody can connect Gmail, Calendar or anything else until an Owner turns it on.

1. Go to **Organization settings**, then **Connectors**.
2. Click **Browse connectors** at the bottom.
3. Pick the connector and click **Add to your team**.

Each person still signs in to it themselves. Turning it on gives nobody access to anyone else's account.

Source: Anthropic's help page "Use connectors to extend Claude's capabilities", on support.claude.com

## Stop Claude Sending Or Changing Things Without A Yes

Each tool on a connection can be set to **Always allow**, **Needs approval** or **Blocked**.

For one person, on any plan:

1. Go to **Customize**, then **Connectors**.
2. Click the connection to see **Tool permissions**.
3. Set every tool that sends, creates, edits or deletes to **Needs approval** or **Blocked**. Leave reading tools on **Always allow**.

On a Team plan, an Owner doing the same thing sets it for the whole company, and Anthropic's help page says individual users cannot override it. That makes it the one real lock in this setup.

Source: Anthropic's help page "Use connectors to extend Claude's capabilities", on support.claude.com

## Give Every Team Member A Skill From Claude's Own Settings (Optional)

A Team plan can hand a skill to everyone without any folder:

1. Make a `.zip` of the skill. The team skill's `zip` command does this.
2. Go to **Organization settings**, then **Plugins & skills**, and check on the **Policy** tab that **Skills** and **Cloud code execution and file creation** are on.
3. Click **Add** at the top right, then **Upload a skill**, and pick the `.zip`.

It shows up for everyone in Customize, Skills, and Anthropic says it also loads in Claude Code for people signed in with their Claude account. Use one route per skill, this or the shared folder, so nobody ends up with two copies of the same skill.

Sources: Anthropic's help page "Provision and manage skills for your organization", on support.claude.com, and https://code.claude.com/docs/en/skills
