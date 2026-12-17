# Security Policy

## Reporting a vulnerability

If you discover a security issue in Avemo Dev, please **do not open a public
issue**. Instead, report it privately:

- Use GitHub's [private vulnerability reporting](https://github.com/philippgerger/avemo-dev-plugin/security/advisories/new), or
- Email **philipp@avemostudio.com** with the details.

Please include:

- A description of the issue and its potential impact.
- Steps to reproduce (a minimal example or the page/site where it triggers).
- The extension version and browser/version you observed it on.

You can expect an initial acknowledgement within a few days. Once a fix is ready,
a patched version will be released and the report credited (unless you prefer to
remain anonymous).

## Scope & data handling

Avemo Dev is a client-side browser extension. It:

- Reads the DOM of the page you're inspecting **only to draw overlays and the
  inspector readout** — page content is never transmitted anywhere.
- Uses the `debugger` permission only while you press "Capture full page": it attaches
  to the current tab for a few seconds to render the page to PNG, then detaches. Files
  are saved with the `downloads` permission to your normal downloads folder. Nothing is
  sent anywhere.
- Lets a page start a capture of ITSELF through a DOM event (`avemo-capture`). That only saves
  a PNG of the page you are on into your Downloads folder, at most once every few seconds,
  and sends nothing anywhere.
- Stores overlay configuration and panel state locally in `chrome.storage.local`.
  Nothing leaves your device.
- Bundles all code and assets (including the Inter font) locally — no
  remotely-hosted code is fetched or executed, per Manifest V3 requirements.
