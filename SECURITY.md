# Security policy

## Reporting a vulnerability

Please report a vulnerability privately, not in a public issue.

Use **Report a vulnerability** under the [Security tab](https://github.com/dominikspiertz/lovelace-porcelain/security/advisories/new)
of this repository. Only you and the maintainer see the report. If you cannot use that form, open an
issue that asks for a private channel and leave out the details.

A report helps most when it says which version you ran (the first line of `porcelain.js`), which
version of Home Assistant, what you did, and what happened instead of what you expected.

You can expect an answer within a few days. A fix ships as a new release, and the advisory is
published once the fix is out. Tell us if you want to be credited.

## Supported versions

Porcelain is in its `0.x` releases. Only the latest release gets fixes.

## What counts

Porcelain runs in the browser with the rights of the person who is signed in to Home Assistant.
These are in scope:

- a name, state or option that runs as code in a card
- a card that sends something to a server other than your Home Assistant
- a card that switches something nobody pressed
- a flaw in the release files, such as a file that does not match its `SHA256SUMS`

These are not:

- the test home, which lets local requests in without a password by design and listens on `127.0.0.1` only
- a vulnerability in Home Assistant or its Marketplace; report it to that project
