# Do Disturb

## Description

Do Disturb is a Chrome extension that shows you, at a glance, whether each person in your family is free or busy. It reads their Google Calendars, so nobody has to update a status by hand.

- **One click to see everyone.** Click the toolbar icon to see each person with a colored status:
  - 🟢 **Free**
  - 🔴 **Busy**
  - 🟡 **Wrapping up soon** or **tentative** (maybe busy)
  - ⚪ **Quiet hours** (when nothing is scheduled), their calendar isn't shared with you, or their status couldn't be loaded (for example, you're signed out)
- **Details on hover.** Hover over (or click) a name to see what they're doing now and what's next.
- **Badge count.** The number on the icon shows how many people are free right now.
- **Works for kids and adults.** For kids, create a calendar you manage for them in Google Calendar. For adults, they share their calendar with your Google account.
- **Private by design.** The extension only asks for read-only calendar access and talks only to Google. There's no server, and your data stays in Chrome.

## How to use

### 1. Load the extension (Load unpacked)
1. Download or clone this repo to your computer.
2. In Chrome, go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder that contains `manifest.json` (`do-disturb`, or `do-disturb-main` if you downloaded a ZIP).
5. Pin the extension: click the puzzle-piece icon in the toolbar, then click the pin next to **Do Disturb**.

To try it before connecting a calendar, open the popup and click **Try a demo**. It shows a sample family.

### 2. Connect Google Calendar
The Settings page opens automatically after you install. You can also open it from the gear icon in the popup.

1. Click **Connect Google Calendar** and approve read-only access.
2. Click **+ Add me**, then **+ Add person** for everyone else.
3. Pick each person's calendar from the dropdown:
   - **Calendars you manage**: yours, plus any you created for your kids.
   - **Shared with you**: calendars other people have shared with you.
   - **Other…**: enter an email if someone's calendar isn't in your list yet.

> **Note:** The Google sign-in app is in **Testing** mode, so only Google accounts listed as test users can connect. If sign-in fails with an "access blocked" error, ask the repo owner to add your account, or set up your own client ID (see below).

### 3. Ask each adult to share their calendar with you
In Google Calendar on a computer, they go to **Settings → (their calendar) → Share with specific people → Add people**, enter your email, and choose:
- **See all event details**: you'll see event names when you hover.
- **See only free/busy**: you'll only see Free or Busy.

Google emails you a link to add their calendar. Once you've added it, it appears under **Shared with you** in Settings. If it doesn't show up, choose **Other…** and enter their email.

### 4. Use it
Click the Do Disturb icon any time to see who's free. Calendars refresh in the background every 5 minutes by default (you can change this in Settings), and the badge is recalculated every minute from the latest data. In Settings you can also turn on **quiet hours** (for example 10pm to 7am), when anyone with nothing scheduled shows as ⚪. Someone in a meeting still shows as busy.

### Updating
After you pull new changes, go to `chrome://extensions` and click the reload icon on the Do Disturb card.

## How status is worked out
- All-day events (birthdays, "Out of office" banners) and events marked **Free** don't count as busy.
- Declined invites are ignored.
- If every current event is tentative (not yet accepted), the person shows as 🟡 tentative. This needs event details: with free/busy-only sharing, tentative events show as busy.
- Within 10 minutes of the end of their last back-to-back event, the person shows as 🟡 wrapping up, even if the event is tentative.
- While the Google app is in Testing mode, Google may ask you to sign in again about once a week. Publishing the app removes this, but Google requires a verification review for calendar access.

## Optional: use your own Google client ID
You only need this if you're forking the project or can't be added as a test user.

1. Go to https://console.cloud.google.com and create a project.
2. **APIs & Services → Library**: search for **Google Calendar API** and click **Enable**.
3. Open **Google Auth Platform** (or **APIs & Services → OAuth consent screen**). Enter an app name and your email, and choose **External** for audience.
4. Under **Audience → Test users**, add each Google account that will sign in.
5. Go to **Clients → Create client**:
   - Application type: **Chrome Extension**
   - Item ID: `ogcjlpabhneoekngibjgonbedfahkhon`
6. Copy the **Client ID** and replace the `oauth2.client_id` value in `manifest.json` with it.
7. Reload the extension in `chrome://extensions`.

The extension ID always matches the Item ID above because `manifest.json` includes a fixed `key`.

## Files
```
manifest.json      extension config (includes the OAuth client ID)
background.js      refreshes on a timer and updates the badge
popup.*            the popup you see when you click the icon
options.*          the settings page
lib/google.js      Google Calendar API calls
lib/status.js      turns events into free / busy / wrapping up
lib/store.js       storage, refresh, badge
lib/demo.js        sample family for demo mode
icons/             toolbar and store icons
```

## Ideas for next versions
- "Notify me when Mom is free"
- "When is everyone free tonight?"
- A manual status ("Driving", "Do not disturb") shared with the family. This needs a small backend.
- A Mac menu bar app and a phone widget
