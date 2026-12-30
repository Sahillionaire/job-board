# Job Board

A private job board for tech companies hiring in Australia. It runs on your own computer, reads each company's public job feed once a day, and lists the Australian jobs.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```
npm install
npm run board
```

Then open http://localhost:3100. The first start loads jobs from 50 companies, which takes a few seconds.

## How it behaves

- **Your data stays here.** Everything is saved in `local/jobs.db`, which git ignores. There is no login, because the board only answers to the computer it runs on.
- **Moving the database:** set `JOB_BOARD_DB` in `.env.local` to a full file path, such as `JOB_BOARD_DB=C:/Users/you/AppData/Local/JobBoard/jobs.db`. Do this if the project sits in a synced folder such as OneDrive or Dropbox, because syncing can lock or corrupt a database that is in use.
- **Checking for jobs:** it checks when it starts, then daily while it stays open. "Check now" runs a check straight away.
- **Hiring systems:** it reads Greenhouse, Lever and Ashby so far.
- **Closed jobs:** a job closes when the company stops listing it. If a feed fails, nothing closes. If a board suddenly lists nothing, jobs stay open until a second empty check.
- **Left out:** "Remote, APAC" jobs that don't name Australia.
- **Companies:** `data/companies.json` loads only on the first start. After that you manage the list in the app.

## Commands

`npm run dev`, `npm test`, `npm run lint`, and `npm run collect` to check for jobs without opening the app.
