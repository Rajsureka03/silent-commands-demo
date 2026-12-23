# Silent Commands

Open the GitHub Pages link in Safari on iPhone or a current desktop browser. Camera access needs HTTPS or localhost. An in-app preview might not support the camera. The single `index.html` bundles the camera model, code and styles.

## Add it to your home screen

- On iPhone, open the site in Safari. Tap **Share** (it may be under the page menu), then **Add to Home Screen**. If **Open as Web App** appears, turn it on, then tap **Add**.
- On Android, open the site in Chrome and tap **Install app** when available. You can also look in the Chrome menu for **Install app** or **Add to Home screen**.

After an online visit finishes caching the app, its camera and practice flow can open offline. Weather, news and public quotes still need a connection. The app caches its own files, not camera frames, contact data or lookup results.

## Use the app

- **Quick start:** Start the camera, hold a neutral pose briefly, and mouth one supported command. If the match is uncertain, pick the intended command or try again. The camera matches supported mouth shapes; it does not transcribe arbitrary words, names or messages.
- **Train for accuracy:** Choose practice words and record three clear, matching samples per word. If a take is faint, off-center or unlike the others, the app explains what to retry. Completed words stay in this browser as normalized mouth-movement patterns. No camera footage, photos, audio, or resting face measurements are saved. You can skip or stop practice and use **Use manual actions instead** anytime.
- The assistant asks one question at a time when a detail is missing. It shows an exact, frozen preview. Tap **Yes, approve**, or use a clear trained silent YES for supported actions. Early, starter or partial YES never runs an action. Cancel with NO or the Cancel button. Approved drafts still have to be opened, checked and sent or saved by you in the destination app.

**Reuse or transfer cues:** After three matching takes for a word, Quick start uses it the next time you open this browser or installed app. You still need a brief neutral pose each time you start the camera. Under **Saved cues and phone transfer**, download your cue profile, move the file privately to the other phone, then open the app there, select the file and approve the listed words. Import replaces only the listed words. Imported YES is disabled for approval until you explicitly enable it for your own profile. The file is not encrypted and the app does not send it anywhere. **Forget saved cues** erases local patterns; separately delete any exported files. Clearing website data or moving to a browser with separate storage can remove access to the local copy. Keep a private backup.

In a dim room, try **Turn on screen light** after starting the camera. It uses a steady bright screen, not a flash or an automatic brightness change. The app can enhance usable dim frames on-device, but you must tap to approve in that mode. If it cannot see your face, camera cues pause. A camera cannot recover information from a completely dark frame.

Under **Local contacts** → **Import selected contacts**, choose a contact from a supported phone browser picker (such as Chrome on Android), a local `.vcf` contact file, or a separate read-only **Google Contacts** search. This site cannot read the iPhone Contacts database directly. On Google Contacts, a search runs only after you tap Search; review and copy a selected name and number or email to this browser. Contacts are not written back to Google or the phone. Google access expires with the tab; chosen local copies remain until removed. Gmail opens a compose screen and does not get account API access. `tel:` and `sms:` open system apps, never place a call or send a message themselves. Some Messages apps may omit the prefilled body; copy it from the approved result and paste it there.

For Calendar and Google Contacts separately, you can turn on **Remember quick reconnect on this browser**. Opening a remembered panel makes the reconnect button ready. Tap it to ask Google to reuse earlier permission. The app saves only the preference, not an account identifier or access token. Google can still ask you to sign in or grant access. Nothing is read automatically. Uncheck it or use Disconnect to turn it off.

**Gmail and Google Photos (optional):** Gmail uses read-only metadata permission and shows up to five inbox senders, subjects and received dates after a tap-approved preview. No bodies, attachments, modifying labels or sending. The Photos Picker asks for permission to see only items you choose; open Google’s own picker to select up to six, return and tap to approve loading their names and types. Open supported photo thumbnails one at a time with a separate tap-approved preview. No whole-library access, backups, uploads, background polling or persistent tokens. Closing the tab disconnects the app.

Supported action words: CALL, TEXT, EMAIL, CALENDAR, NAVIGATE, MUSIC, NOTE, REMINDER, WEATHER, PHOTO, NEWS, INVESTMENTS. The old four-cue Color practice is still available under optional camera practice.

- CALL and TEXT open Phone or Messages; SMS prefill can vary. EMAIL opens Gmail compose with a default mail-app fallback. Nothing sends on its own.
- CALENDAR pre-fills a Google Calendar event and offers an `.ics` file. REMINDER opens a 15-minute calendar event draft; add your notification and save it in Google Calendar. These two cues never read your calendar. The optional Personal Google Calendar panel uses its own account consent and a tap-only preview and approval to read the next seven days; it never reads in the background.
- NAVIGATE prepares Google Maps directions to a destination you provide. MUSIC opens a Spotify, Apple Music or YouTube link you provide. In the manual controls, you can save a destination or link in this browser. NOTE copies or exports the current text without saving or syncing to a notes account.
- Photos come from the open front camera and are not uploaded.
- Weather fetches from [Open-Meteo](https://open-meteo.com/). Approximate coordinates are sent only when chosen and permitted. The default uses Dallas, TX.
- News shows selected headlines from [Wikipedia Current events](https://en.wikipedia.org/wiki/Portal:Current_events).
- The watchlist uses public, potentially delayed quotes via [TradingView](https://www.tradingview.com/widget-docs/widgets/tickers/single-ticker/). Enter up to five exchange-prefixed symbols (for example `NASDAQ:AAPL`). It does not show personal holdings or balances. No bank or broker connection, trades, or payments.

The page never opens a microphone. Camera frames and practice samples are processed on the device. The page saves contacts, watchlist, the saved destination and the saved music link in this browser's storage, shared with other pages on the same origin. Use the in-app clear button to remove this data. Lookups contact the stated provider only after approval.

V1 changes the controls and workflow around the existing MediaPipe model. The embedded MediaPipe runtime is licensed under Apache 2.0; attribution and license are included in the HTML source.
