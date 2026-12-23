# Silent Commands | Hands preview

A standalone first preview of hand input, separate from the mouth-cue app. It uses three gestures for local practice only: thumbs up suggests blue, a raised index finger suggests amber, and a two-finger V suggests violet. Start camera tracking, keep both hands out of frame briefly, then show and hold one sign. Lower your hand fully between attempts. The sign only proposes a change. Review and tap **Approve color change** or **Cancel**. The preview expires after 15 seconds.

Camera frames are processed in the browser. No microphone access, accounts, storage of video or results, telemetry, outside lookups, or messages. The vision code, WASM and model are served from the same origin. First load is about 17.5 MB before HTTP compression; the camera stays off until requested. Hiding the page stops the camera and drops any preview.

## Run locally

From this folder, run `python3 -m http.server 8765 --bind 127.0.0.1` and open `http://127.0.0.1:8765/hand-preview/` in a current desktop browser. On a phone, open a standalone HTTPS deployment, not a file attachment or an embedded preview. The desktop address above is local to the computer. Keep the entire `hand-preview/` directory together. The original Silent Commands app is not part of this folder and needs no changes.

`node --test` checks the detector gate. To try recognition, test each gesture five times in good light, then in dim light with the same device and framing; count correct, incorrect, missed and false previews. Include a fist, open palm, two hands and ordinary movement. Gesture accuracy on a physical iPhone or Android phone has not been measured.

## MediaPipe components

Google MediaPipe task documentation: https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer

The JavaScript and WASM are the MediaPipe vision runtime carried by the original web demo, with its GestureRecognizer export exposed instead of the FaceLandmarker export. Its applicable license notices are included in `hand-preview/assets/MEDIAPIPE-LICENSE.txt`. Gesture model: Google MediaPipe Gesture Recognizer float16, version 1, SHA-256 `97952348cf6a6a4915c2ea1496b4b37ebabc50cbbf80571435643c455f2b0482`. The test photos are Google MediaPipe's standard fixture images, referenced at https://github.com/google-ai-edge/mediapipe/blob/a1ff14c8/third_party/external_files.bzl, and are not included with this prototype.
