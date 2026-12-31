# Find my photos: setup

Members take a selfie at **Events → Find my photos** and get the event photos they are in.
The photos, their small copies and the face index all stay in one Google Drive folder. Supabase stores none of it.

## 1. Read the photos (Google Colab, free)

1. Make one Google Drive folder for all events, such as `Event photos`, and put each event's folder inside it. Guest links open one of these inner folders, so photos lying directly in the outer folder cannot be shared with guests.
2. Open `tools/photo-finder.ipynb` in [Google Colab](https://colab.research.google.com) (File → Open notebook → GitHub, or Upload).
3. Paste the folder link, press play, and sign in with the Google account that owns the folder.
   If the photos belong to someone else, make your own `Event photos` folder, put a shortcut to their folder in it, and use the link of your folder. The portal must be able to open their folder too: keep it open to anyone with the link, or have the owner share it with the service account below.
4. Keep the tab open until it says **Finished**. If it stops, press play again and it continues.

It adds a subfolder called `Photo finder files`. Do not delete or rename it. It needs a few GB of free Drive space.

## 2. Let the portal read the folder

1. In [Google Cloud](https://console.cloud.google.com), make a project and turn on the **Google Drive API**.
2. Go to IAM & Admin → Service Accounts, create a service account with no roles, then Keys → Add key → JSON. A file is downloaded. Keep it private: never put it in this repository.
3. Share the Drive photo folder with the service account's email address, as **Viewer**. Do not make the folder public.
4. In Vercel → Settings → Environment Variables add these two, then redeploy:
   - `GOOGLE_DRIVE_KEY`: everything inside the JSON file
   - `PHOTO_DRIVE_FOLDER`: the folder link

## 3. Links for guests (optional)

Guests without a login can search the photos of one event with a code or QR code.

1. In Supabase → SQL Editor, run `supabase/migrations/360_photo_search_links.sql`. It must say `on`. It only keeps the links and a count of searches, no photos or faces.
2. Admins and the Multimedia wing open **Events → Find my photos → Links for guests**, choose the event folder and the last day, and download the QR code.
3. Guests scan it, or type the code at `/photos/find` (the button on the website's Photos tab).

Folders with K-12, school, children or kids in the name are never open to guests. **This goes by the name only**: check that every folder with children has such a name before you make a link. Members can still search those folders.
A link can be turned off at any time. Photos a guest has already found stay open for up to two hours.
Each browser can search 10 times an hour, and one Wi-Fi network 300 times.

## Later

- New photos: add them to the folder and run the notebook again. Only the new ones are read. The portal shows them within 5 minutes.
- Deleted photos: run the notebook again and they leave the search. Their copies stay in `Photo finder files` until you delete them.
- Wrong people or missing photos: change `SURE_MATCH` in `lib/face-match.ts`. Higher is stricter.

## Privacy

Face numbers are personal data. Tell people at events that members can search the photos by face, and take a photo out of the folder if someone asks.
The selfie stays on the member's device. Only its face numbers are sent, and they are not saved.
Photo links from a search work for two hours, also for someone without a login.
