# Find my photos: setup

Members take a selfie at **Events → Find my photos** and get the event photos they are in.
The photos, their small copies and the face index all stay in one Google Drive folder. Supabase stores none of it.

## 1. Read the photos (Google Colab, free)

1. Put all event photos in one Google Drive folder. Subfolders are fine; their names are shown with the photos.
2. Open `tools/photo-finder.ipynb` in [Google Colab](https://colab.research.google.com) (File → Open notebook → GitHub, or Upload).
3. Paste the folder link, press play, and sign in with the Google account that owns the folder.
4. Keep the tab open until it says **Finished**. If it stops, press play again and it continues.

It adds a subfolder called `Photo finder files`. Do not delete or rename it. It needs a few GB of free Drive space.

## 2. Let the portal read the folder

1. In [Google Cloud](https://console.cloud.google.com), make a project and turn on the **Google Drive API**.
2. Go to IAM & Admin → Service Accounts, create a service account with no roles, then Keys → Add key → JSON. A file is downloaded. Keep it private: never put it in this repository.
3. Share the Drive photo folder with the service account's email address, as **Viewer**. Do not make the folder public.
4. In Vercel → Settings → Environment Variables add these two, then redeploy:
   - `GOOGLE_DRIVE_KEY`: everything inside the JSON file
   - `PHOTO_DRIVE_FOLDER`: the folder link

## Later

- New photos: add them to the folder and run the notebook again. Only the new ones are read. The portal shows them within 5 minutes.
- Deleted photos: run the notebook again and they leave the search. Their copies stay in `Photo finder files` until you delete them.
- Wrong people or missing photos: change `SURE_MATCH` in `lib/face-match.ts`. Higher is stricter.

## Privacy

Face numbers are personal data. Tell people at events that members can search the photos by face, and take a photo out of the folder if someone asks.
The selfie stays on the member's device. Only its face numbers are sent, and they are not saved.
Photo links from a search work for two hours, also for someone without a login.
