# Do Disturb

A Chrome extension that shows whether each family member is free or busy, based on Google Calendar.

- Click the toolbar icon to see everyone, each with a colored status: 🟢 free, 🔴 busy, 🟡 wrapping up soon or tentative, ⚪ quiet hours or calendar not shared.
- Hover over (or click) a name to see what they're doing now and what's next.
- The badge on the icon shows how many people are free right now.
- Kids: create a calendar you manage for them in Google Calendar and pick it in Settings.
- Adults: they share their calendar with your Google account, and it appears in your list.

Want to see it before setting anything up? Load the extension (step 3), open the popup and click **Try a demo**.

## Setup (about 10 minutes, one time)

### 1. Create a Google Cloud project
1. Go to https://console.cloud.google.com and create a new project (e.g. "Do Disturb").
2. **APIs & Services → Library**, search for **Google Calendar API**, then click **Enable**.

### 2. Set up sign-in (OAuth)
1. Open **Google Auth Platform** (or **APIs & Services → OAuth consent screen**).
2. Fill in the app name ("Do Disturb") and your email. For audience, choose **External**.
3. Under **Audience → Test users**, add the Google account you'll sign in with.
4. Go to **Clients → Create client**:
   - Application type: **Chrome Extension**
   - Item ID: `ogcjlpabhneoekngibjgonbedfahkhon`
5. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
6. Open `manifest.json` and replace `PASTE_YOUR_CLIENT_ID.apps.googleusercontent.com` with it.

The extension ID always matches the Item ID above because `manifest.json` includes a fixed `key`.

### 3. Load the extension
1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and select this folder.
3. Pin the icon: puzzle-piece menu → pin **Do Disturb**.

### 4. Add your family
The Settings page opens automatically. You can also click the gear in the popup.
1. **Connect Google Calendar** and approve read-only access.
2. **+ Add me**, then **+ Add person** for everyone else. Pick each person's calendar from the dropdown:
   - **Calendars you manage**: yours, plus any you created for kids.
   - **Shared with you**: calendars others have shared with you.
   - **Other…**: enter an email if someone's calendar isn't in your list yet.

### Sharing a calendar with you (for each adult)
In Google Calendar on a computer: **Settings → (their calendar) → Share with specific people → Add people**. Enter your email and choose:
- **See all event details**: you'll see event names on hover.
- **See only free/busy**: you'll only see Busy/Free.

## Notes
- The extension only requests read-only access (`calendar.readonly`) and talks only to Google. There's no server, and your data stays in Chrome.
- All-day events (birthdays, "Out of office" banners) and events marked **Free** don't count as busy. Declined invites are ignored.
- While the Google project is in **Testing** mode, Google may ask you to sign in again about once a week. Publishing the app removes this, but Google requires a verification review for calendar access.

## Files
```
manifest.json      extension config (paste your client ID here)
background.js      refreshes on a timer and updates the badge
popup.*            the dropdown
options.*          the settings page
lib/google.js      Google Calendar API calls
lib/status.js      turns events into free / busy / wrapping up
lib/store.js       storage, refresh, badge
lib/demo.js        sample family for demo mode
```

## Ideas for next versions
- "Notify me when Mom is free"
- "When is everyone free tonight?"
- Manual status ("Driving", "Do not disturb") that's shared with the family. This needs a small backend.
- Mac menu bar app and a phone widget
