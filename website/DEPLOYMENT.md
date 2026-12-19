# Qicket releases

Push website changes to main. Review [Actions](https://github.com/ashlygoosen-lang/Qicket/actions/workflows/website.yml). The workflow validates SQLite migrations, builds the site and publishes browser assets. It records the commit and a digest of server code and migration files using GitHub OIDC. Only trusted maintainers should have write access to main.

[Check live status](https://flicker-shorts.vincent-kafu-2671.chatgpt.site/_release). A pending release waits for the linked Sites cloud task. The worker and migrations are current when active equals requested. A successful Actions check confirms queueing, not completion of the hosted deployment. Multiple pushes can be combined into the latest validated revision. Keep changes compatible with the previous frontend and backend while rollout is in progress.

Edit website/src/api.js, daily.js or publish.js for hosted server changes. Add numbered schema files in website/drizzle in sequence. Use CREATE TABLE, CREATE INDEX or ALTER TABLE ADD COLUMN with a constant default where needed. Separate statements with --> statement-breakpoint. Preserve applied files. Backfills, destructive changes, secrets, host configuration and changes to the trusted build or sync scripts require separate management. Do not revert an applied migration. Revert code with a forward commit and append corrective SQL instead. Sites may apply migrations before a worker fails.

The standalone Node service at the repository root is for local testing. The app stores and installed phone apps have their own release processes.
