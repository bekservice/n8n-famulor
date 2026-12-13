## 2.34.0 — 2026-12-13

- Start a workflow when a call, email, chat or Loop call enters the open Inbox with the new Famulor Polling Trigger event New Inbox Entry. It fires again when a solved entry returns to the Inbox. Switch the Inbox on under Settings → Data → Triage first. Entries already in the Inbox when you activate the workflow are skipped.
- Work the Inbox from a workflow with nine History actions. **List the Inbox**, read or change an entry's triage (status, priority, assignee, due date), and **Add an internal note**. A note that mentions @Milian with `ask_milian` hands its task to Milian, which answers in the notes. Create, read, change and delete Inbox tasks, for example a callback with a due date. **Update Inbox statuses** also takes tasks.
- **Update data retention settings** takes two new periods: `loop_months` for Loop calls with their recordings and `tasks_months` for solved or closed Inbox tasks. It also sets the period of every other channel shown in the app, for example `linear_months`, `notion_months`, `instagram_months` or `gmail_months`.
- After publication, update your community node to `n8n-nodes-famulor@2.34.0`.

## 2.33.0 — 2026-12-13

- Add three Milian actions to version 3. Read the workspace setting, turn Milian Autopilot on or off, or check for a suggestion about recent calls and automations. Reading a suggestion never starts a call or sends a message.
- Saved operations, field names, polling events and webhooks stay compatible. After publication, update your community node to `n8n-nodes-famulor@2.33.0`.

## 2.32.0 — 2026-12-13

- Add an optional inbound assignment to **Update Phone Number** and **Set a Loop phone number route**. Connect one line without moving other numbers and pass the expected current destination. Existing saved fields retain their names and types.
- After publication, update your community node to `n8n-nodes-famulor@2.32.0`.

## 2.31.0 — 2026-12-13

- Enable the workspace signature separately for Gmail and Outlook. A saved reply draft has delivery status draft.
- After publication, update your community node to `n8n-nodes-famulor@2.31.0`.

## 2.30.0 — 2026-12-13

- Resend signed webhooks for one completed Loop call using Run history actions.
- After publication, update your community node to `n8n-nodes-famulor@2.30.0`.

## 2.29.0 — 2026-12-13

- Read and update the order of backup models for a pipeline assistant.
- After publication, update your community node to `n8n-nodes-famulor@2.29.0`.

## 2.28.0 — 2026-12-13

- Pin a dashboard to the workspace Home screen when creating or updating it.
- After publication, update your community node to `n8n-nodes-famulor@2.28.0`.

## 2.27.0 — 2026-12-13

- Set the recipient countries in an RCS application and check the reviewed draft before booking.
- After publication, update your community node to `n8n-nodes-famulor@2.27.0`.

## 2.26.0 — 2026-12-13

- Choose a Messenger Page with a Business Login code. Existing token mappings stay available.
- After publication, update your community node to `n8n-nodes-famulor@2.26.0`.

## 2.25.0 — 2026-12-13

- Set the announcement and text used during an assistant’s knowledge search.
- After publication, update your community node to `n8n-nodes-famulor@2.25.0`.

## 2.24.1 — 2026-12-13

- Require an area code for local number verification. Keep the saved Prefix input optional for mobile and national numbers.
- After publication, update your community node to `n8n-nodes-famulor@2.24.1`.

## 2.24.0 — 2026-12-13

- Filter voices for translation without changing the default voice list.
- After publication, update your community node to `n8n-nodes-famulor@2.24.0`.

## 2.23.0 — 2026-12-12

- Read yesterday’s workspace results, hourly counts and matched credits. Preview a proposed improvement for a failed test and compare it with current and saved instructions after approval.
- Existing actions and triggers keep their saved inputs. After publication, update your community node to `n8n-nodes-famulor@2.23.0`.

## 2.22.0 — 2026-12-12

- Check a local number address in Germany, Austria or Switzerland before submitting a verification. Towns and area codes are suggestions. Swiss street lookup requires explicit permission.
- The new action uses `phone_numbers:read`. Saved actions and triggers keep their inputs.
- After publication, update the community package to `n8n-nodes-famulor@2.22.0`.

## 2.21.0 — 2026-12-11

- Read the current generation and estimated credits for a retained Loop call recording. Start a one-off transcription or repeat it after approval with a user-owned credential.
- Existing actions, polling events and signed webhook events keep their saved inputs and behavior.
- After publication, update your community node to `n8n-nodes-famulor@2.21.0`.

## 2.20.0 — 2026-12-11

- Read or update personal transcription preferences and workspace extraction fields with four new Loop actions. Personal settings require a user-owned credential. Workspace settings require administrator access.
- Manage member transcription, availability, and team groups. Workspace administrators can lock personal Loop settings for an individual member.
- Filter **List Loop calls** by phone status, Inbox status, assignment, date, and duration. Inbox filters also require `calls:read`.
- Choose `loop.call.completed` in the signed Famulor Trigger to receive completed Loop calls, including the post-call processing outcome. Assistant call triggers keep their existing behavior.
- After publication, update your community node to `n8n-nodes-famulor@2.20.0`.

## 2.19.0 — 2026-12-04

- In **Leads → List Audience contacts**, set **Match** to `any` to include contacts that satisfy at least one filter. Omit **Match** to require all conditions. Saved segments accept the same mode in their **Filters** input.
- After publication, update your community node to `n8n-nodes-famulor@2.19.0`.

## 2.18.0 — 2026-12-04

- Use **Tools → Test HTTP or code tool** with type `code` to test a code-tool configuration with sample inputs and conversation variables. Tests can send real requests.
- After publication, update your community node to `n8n-nodes-famulor@2.18.0`.

## 2.17.0 — 2026-12-04

- In **Leads → List Audience contacts**, add conditions for name, phone or email and optionally a range for the next scheduled call attempt. Enter the contact conditions as a JSON array in **Contact Fields**. The **Create a segment** action accepts the same conditions in its existing **Filters** input.
- After publication, update your community node to `n8n-nodes-famulor@2.17.0`.

## 2.16.0 — 2026-12-02

- Use **History → Change Inbox status for multiple conversations** to apply one status to up to 100 calls, email threads and messaging conversations. Review the result for each entry.
- After publication, update your community node to `n8n-nodes-famulor@2.16.0`.

## 2.15.0 — 2026-11-20

- In **Carrier Connections → Switch the region of an imported Twilio number**, choose **Create Secure Trunk** and use the Managed Token from the preview to switch incoming and outgoing routing. The action uses the saved Twilio connection. Existing workflows keep their current trunk, direction and SIP login inputs.
- After publication, update your community node to `n8n-nodes-famulor@2.15.0`.

## 2.14.0 — 2026-11-19

- Filter **Avatars → Browse avatar library** by a standard style or a named style from the catalog response. Existing style values in saved workflows continue to work.
- After publication, update your community node to `n8n-nodes-famulor@2.14.0`.

## 2.13.0 — 2026-11-19

- Preview, switch and restore the Twilio voice region of an imported number in Carrier Connections. Use the saved target login, or enable the SIP login stored in your Famulor API credential. Pass the `switch_revision` from Preview or Switch to Restore. If `cleanup_pending` is true, repeat Restore with that revision after calls drain.
- After publication, update your community node to `n8n-nodes-famulor@2.13.0`.

## 2.12.0 — 2026-11-19

- Find countries, subdivisions and holiday keys with **Bookings → Get the booking holiday catalog**. Set **Public Holidays** when creating or updating an event type. Use `null` to remove the policy.
- Read or change the title and description for the workspace’s white-label link preview with the new actions under **Settings**. Send `null` to reset either field. Requires a workspace owner or admin and white-label access.
- Saved event-type update workflows keep their parameter keys and requests. A new update can send the holiday setting alone.
- Update to `n8n-nodes-famulor@2.12.0` after publication. npm publication and Creator Portal approval are separate.

## 2.11.1 — 2026-11-18

- Enter one Twilio Auth Token for the selected voice region in Create Carrier Connection. Ireland and Australia can connect with their regional token alone. Saved workflows keep their existing credential inputs.
- Update to `n8n-nodes-famulor@2.11.1` after publication. npm publication and Creator Portal approval are separate.

## 2.11.0 — 2026-11-18

- Choose the Twilio voice region and reuse an existing Twilio account in the Create Carrier Connection action.

## 2.10.1 — 2026-11-17

- Offer `assemblyai` as an `tts_provider` on Update and Replace Assistant so workflows can use the current speech provider catalog.

## 2.10.0 — 2026-11-16

- Read and update automatic blocking after calls. Switching it off skips post-call opt-out detection; existing blocks remain active. Existing workflow inputs are unchanged.
- Update to `n8n-nodes-famulor@2.10.0` after publication. npm publication and Creator Portal approval are separate.

## 2.9.0 — 2026-11-12

- Add 23 actions from the current public API: launch a campaign now or at a scheduled time (with the required compliance confirmation and an optional check that the reviewed sequence is unchanged), pause, resume, cancel a scheduled start, duplicate, and per-contact campaign analytics; app action tools (create, get, update, test) and the app actions of a connected app; US federal and state do-not-call checks; Cal.com accounts (sign-in link, list, disconnect) and their event types; company sender test numbers; plan usage; permanent deletion of Audience contacts; cancelling a CRM sync run; adding an address to a number verification.
- Refresh 22 existing actions without changing saved inputs. Create and Update Campaign accept call sequences, number pools, contact time zones, holidays and double dial. Start Campaign accepts the optional compliance confirmation; saved nodes still send no body. Ask Milian accepts `effort`, List Voices filters by `translation`, List History accepts the QA result `not_scorable`, and Submit Company Sender accepts `expected_updated_at`. Suppression, tool, QA, usage-rate, number purchase and verification actions use the current descriptions.
- Add immutable saved-input coverage for all 510 actions of 2.8.0. Update to `n8n-nodes-famulor@2.9.0` after publication; npm publication and Creator Portal approval remain separate.

## 2.8.0 — 2026-11-10

- Add the optional `direction` filter (`outbound`, `inbound`, `both`) to List Suppression Entries. Add Suppression Entry accepts `direction` in its request body: `inbound` blocks incoming calls and messages from that phone or email, `both` blocks both directions. Without it, entries stay outbound opt-outs as before.
- Refresh only these two suppression actions with the scoped generator mode. Existing workflows keep their saved inputs; the New Suppression Entry event now includes each entry's direction.
- Update the community package to use the inbound block after publication; npm publication and Creator Portal approval remain separate.

## 2.7.0 — 2026-11-05

- Add an action to permanently delete ended or canceled native bookings by explicit ID. The action reports deleted and skipped bookings separately. Existing workflow inputs stay compatible.

## 2.6.0 — 2026-11-04

- Add company sender applications, brand asset upload, verification refresh and sending from an SMS connection.
- Preserve the complete 501-action 2.5.0 contract, including editing unused customer payment links and its scoped generator mode. Add immutable saved-input coverage for that baseline.
- Existing SMS sends keep their number selection and required inputs. Delivery mode, rich RCS content and explicit SMS fallback text are optional additions.
- Allow explicit incoming RCS default routing on connector create/update; preserve true and false choices. Plain-text SMS fallback uses the original message.
- Add searchable company sender and SMS connection selections. SMS conversation events continue to include RCS in the same channel.
- Update the community package to use these operations after publication; npm publication and Creator Portal approval remain separate.

# 2.5.0

- Edit an unused customer payment link with the optional `replace_payment_id` field on Create Platform Custom Payment. Existing workflows keep their saved inputs.

# 2.4.0

- Refresh the catalog to 501 API operations. New automation actions: folders (`listAutomationFolders`, `createAutomationFolder`, `updateAutomationFolder`, `deleteAutomationFolder`), keyless export and import (`exportAutomation`, `importAutomation`), share links (`shareAutomation`, `getAutomationShare`, `revokeAutomationShare`, `importSharedAutomation`), built-in templates (`listAutomationTemplates`, `getAutomationTemplate`, `useAutomationTemplate`) and `duplicateAutomation`. `listAutomations` filters by `folder_id`; `createAutomation` and `updateAutomation` accept `folder_id`. Imports, shares and templates always create drafts without keys or connections.
- Pick up current API descriptions and enum values for audience contacts, history, messaging connectors, suppression entries, assistants, team invites and memory settings. Preserve all 487 existing 2.3.1 action routes and input contracts.

# 2.3.1

- Refresh the catalog to 487 API operations, adding Magicline Connect studio discovery (`discoverMagiclineConnectStudios`), Magicline Connect API setup (`connectMagiclineConnect`), multi-studio `studio_ids` support on Magicline Open API connections, `speak_transfer_greeting` on assistant handoff tools, and updated reseller managed-plan shortage policy descriptions. Preserve all 485 existing 2.3.0 action routes and input contracts.

# 2.3.0

- Address the n8n 2.2.0 update review: add a real read-only credential connection test, complete webhook lifecycle methods, use n8n error types throughout utility code, and correct all codex package prefixes/schema versions.
- Add automatic signed webhook subscriptions in new trigger version 4. Saved version-2/3 receivers keep their explicit manual mode; automatic mode manages only its dedicated subscription.
- Refresh the catalog to 485 API operations, adding browser session/recording, Magicline connection, automation connection import and webhook subscription actions. Preserve all 474 saved 2.2.0 action routes and input contracts.
- Return browser recordings as binary video files and preserve exact response bytes.
- Provide themed branded icons and enforce the official strict CLI linter plus source/distribution scanner in CI and publication gates.

# 2.2.0

- Refresh the native action catalog to all 474 current public API operations, adding 51 actions for private AI Avatars, Shopify, assistant fallback voices, saved History views, email setup and workspace management.
- Update AgentMail inbox selection, assistant options and current request/response descriptions.
- Custom email domain connections require the displayed one-time price in `expected_credits`; existing connections remain unchanged. Private avatar creation also requires consent and the current price after the photo has been uploaded.
- Preserve saved custom-domain email address selections when the domain field becomes optional.
- Preserve saved History text filters and resource locators while supporting the current array filters.
- Preserve existing operation IDs, saved version-2 nodes, all 32 polling events and five signed webhook events. No workflows are activated by installing this update.

# 2.1.1

- Keep HTTP status codes from n8n API errors and explain personal credit-warning restrictions for service-account keys without exposing raw transport errors.
- Test the connection through credential self-inspection, so keys without assistant-read scope can connect.
- Show the user-owned credential requirement before personal credit-warning operations.
- Remove the editable Base URL from new connections; retain previously saved hosts and the default Famulor origin.
- Correct signed booking webhook setup and guide call/conversation events to polling when signed delivery is unavailable.
- Correct native action labels and the credential documentation link.

# 2.1.0

- Add 423 native resource/operation actions covering the current Famulor public API, with generated per-operation fields and 13 searchable resource families.
- Add 32 polling events and signed call, conversation and booking webhook events.
- Store new webhook secrets in encrypted n8n credentials; validate events and assistant filters before emitting.
- Preserve saved version-2 action/webhook nodes; new nodes default to version 3.
- Preserve intentionally supplied clears and omit unselected optional fields. Link action results and errors to their input items.
- Restrict new transport to HTTPS Famulor origins, block redirects and avoid automatic write retries.
- Refresh the official Famulor logo, current n8n development types/linter, documentation and release checks.

# Changelog

## 2.0.0

Breaking rebuild for **Famulor Platform 2.0 / API v1**. No Classic 1.0 compatibility mode.

### Breaking

- Default host is `https://app.famulor.io`. `https://app.famulor.de` is rejected (Classic 1.0, no `/api/v1`).
- All requests go to `/api/v1`. Paths such as `/api/user/make_call` and `/api/user/me` are gone.
- Auth is `Authorization: Bearer fam_…`. Workspace is implied by the key. No `X-Workspace-Id` / `X-Tenant`.
- IDs are UUID strings (assistant, call, campaign, phone number). Integer IDs are gone.
- Make Call body is `assistant_id` + `to_number` (E.164), optional `phone_number_id` and `lead`. Removed request fields: `variables`, `phone_number`, `from_number`, `lead_id`.
- Call Completed trigger verifies `X-Famulor-Signature` (`sha256=<hmac_sha256(raw_body, secret).hex>`). Unsigned `assistants.webhook_url` is not the trigger contract.
- Removed Classic resources: AI generate-reply, conversation, SMS, tools, user, integer leads, assistant languages/models/voices helpers, campaign start/stop.

### Added

- Optional credential **Base URL** for verified whitelabel hosts (default `https://app.famulor.io`).
- Call Get / Get Many against `/api/v1/calls`.
- Assistant Get / Get Many / Create against `/api/v1/assistants`.
- Campaign Get Many / Create against `/api/v1/campaigns`.
- Unit tests for HMAC verification and Make Call payload construction.
- Official 2026 Famulor Toggle-Mark as the node, credential, and README icon (cyan `#1FD5FA` rounded toggle). The previous white serif-F is gone.

### Credentials UI

- API key (password), optional Base URL. No workspace ID field.
