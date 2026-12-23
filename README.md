SILENT COMMANDS · V0

Desktop: Unzip, then open index.html directly in a current Chrome browser.
If your browser blocks camera access for a local file, serve this folder:

  python3 -m http.server 8000 --bind 127.0.0.1

Then open http://localhost:8000 in your browser. On an iPhone, serve index.html from an approved HTTPS host and open the HTTPS link in Safari. The iPhone Files preview and in-app link previews aren't the full Safari browser and may not allow camera access. No build, backend, or external downloads are needed by the page.

Tap Start camera, allow access, then set a relaxed neutral pose in good front light. Record three samples each of EE (confirm), OO (cancel), POP (next color), and AH (request reset). For each sample, tap Record sample, wait for Go, make the shape once, and relax again. In Live mode, POP changes the color. AH asks to reset it and waits for EE (confirm) or OO (cancel). Silence or an unclear match does nothing. No other app or device is controlled.

The model, code and styling are all inside index.html. There is no microphone input, upload, analytics, or account needed. Practice data is kept in memory and cleared on stop or reload. This is a four-cue demo, not open-vocabulary lip reading.

The embedded MediaPipe runtime is licensed under Apache 2.0; attribution and the license are included in the HTML source.
