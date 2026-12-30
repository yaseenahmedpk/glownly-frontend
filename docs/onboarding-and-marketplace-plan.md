# Onboarding and marketplace data plan

Status: updated 30 December 2026. Built so far: phases 0 and 1 (safety fixes and services) and the owner's part of phase 4 (listing page) and the review screen of phase 5, not yet deployed. Owners, and branch managers through the role permission `can_receive_listing_notification`, are told about every decision in the web app (dashboard notice, bell, live alert, phone push). The customer app shows approved shops only, in the design of the preview (phase 7, customer app). Still open: WhatsApp messages to owners, the map, and the marketplace on the website.

## 1. Goal

A shop owner with no IT experience can set up on a phone without help. By launch, every shop can also supply the details needed to appear on the marketplace, first in the customer app and then on the website.

### Decisions made

| Topic | Decision |
|---|---|
| Marketplace | Customer app and website |
| Going live | Remaken approves each shop |
| Country | Malaysia only |
| Booking | Not at launch: find, directions and WhatsApp only |
| WhatsApp number | One central Remaken number for every shop. The Remaken team reads the message and passes it to the branch |
| Current marketplace list | For demo only: it shows every active branch until approval is built, then approved shops only |
| Map | No Google Maps key yet. Until then: phone location, or coordinates pasted from Google Maps |
| Photo / logo | At least one photo required, logo optional |
| Business types | All |

### Not included

Online booking, payments, reviews on the marketplace, and countries other than Malaysia.

## 2. How it works for the owner

**Stage 1, Setup:** required before using the system. Three steps, as today.

**Stage 2, "Get your shop on Remaken":** a dashboard checklist, done any time. The shop can use the system while it is incomplete or waiting for approval.

### What the shop mobile app already does

- **Branch times:** the branch screen saves opening and closing times for one or more shifts. Setup, the web Branches page and the app share this data, so owners are never asked twice.
- **Branch location:** the branch screen can save the phone's current GPS position. It shows only the coordinates: no map, no draggable pin and no address search.
- **Off days:** these belong to each staff member's schedule, not to the branch. They are used for attendance and salary.
- **Signup:** turned off in the app, so new owners sign up on the web.

## 3. Stage 1 screens

### Signup (small changes)

- Remove "This is the last step". Say "Next, we'll set up your shop".
- Add a visible "Need help? WhatsApp us" button on every signup and setup screen, with a message that names the current step. `VITE_SUPPORT_WHATSAPP` must be set in production or the button is hidden.

### Step 1: About your business

- Business type: choose all that fit.
- "Just me" or "I have a team".
- "At my shop" or "I travel to customers".

Owners who choose "Just me" never see the word "branch" during setup. The branch is still created in the background.

### Step 2: Location and hours

**Works at a shop**

1. Two choices: "I'm at my shop now" (phone location) or "Search shop name or address".
2. A map with a draggable pin: "Is this your shop's entrance?"
3. Address, city, state and postcode are filled in and can be edited. Optional: unit, floor or landmark.
4. Opening and closing time, as today.

**Travels to customers**

1. The same search or phone location, titled "Where do you start from?", with the note "Customers will not see this address".
2. "How far do you travel?": 5, 10, 20 or 30 km, drawn as a circle on the map.
3. Working hours, as today.

**When something fails**

| Problem | What happens |
|---|---|
| Location permission refused | Show the search box with a short explanation |
| Phone location is inaccurate (over 50 m) | Ask the owner to move the pin |
| Map does not load | Show today's address form and add "Confirm your location" to the checklist |
| Pin is outside Malaysia | Ask the owner to check it |

### Step 3: Services and prices

- Ready-made services for the chosen types, with at most three ticked in advance.
- Prices are saved on the device while typing, so a reload does not lose them.
- "Add your own service" stays.
- A price is still required for each ticked service. Do not pre-fill prices: owners could publish wrong ones by accident. Show an example such as "e.g. 25" instead.

### Finish

"Your shop is ready", with two buttons: "Get my shop on Remaken" and "Go to dashboard".

## 4. Stage 2 checklist

| # | Item | Required | Notes |
|---|---|---|---|
| 1 | Confirm location | Yes | Already done if the pin was set in setup |
| 2 | Add photos | Yes, 1 to 8 | Shopfront, inside or their work; camera or gallery |
| 3 | Agree to be shown publicly | Yes | Clear text and a tick box, never pre-ticked |
| 4 | Weekly closing days | Yes | Seven day buttons and "Open every day". Suggest the days when every staff member is off; the owner confirms |
| 5 | Logo | No | Initials are shown if missing |
| 6 | Short description | No | 300 characters |
| 7 | Good to know | No | Tick boxes, see below |

Then: **Preview**, showing exactly what customers will see, and **Send for approval**.

Tick boxes, for filtering and analysis:

- **Customers served:** everyone, men only, women only, children welcome
- **Facilities:** parking, private room, female staff available, air-conditioning, wheelchair access, prayer room nearby
- **Payment:** cash, card, DuitNow QR, e-wallet
- **Languages:** Malay, English, Chinese, Tamil

## 5. Services by business type

Durations are starting suggestions. Confirm each list with one or two real owners. **Bold** = ticked in advance.

| Type | Services (minutes) |
|---|---|
| Barber Shop | Existing Men and Kids lists |
| Hair Salon | Existing Men, Women and Kids lists |
| Beauty Salon | **Basic facial (60)**, Deep cleansing facial (75), Acne facial (75), **Eyebrow threading (15)**, Full face threading (30), Eyebrow shaping (20), Underarm waxing (20), Arm waxing (30), Half leg waxing (30), Full leg waxing (45), Eyelash extensions (90), Lash lift (60) |
| Nail Studio | **Classic manicure (45)**, **Classic pedicure (60)**, Gel manicure (60), Gel pedicure (75), Gel removal (30), Nail extensions (120), Nail art (30), Nail repair (15), Hand spa (30), Foot spa (45) |
| Spa | **Body massage (60)**, Aromatherapy massage (60), Hot stone massage (90), **Body scrub (45)**, Body wrap (60), Facial (60), Foot spa (45), Spa package (150) |
| Massage | **Traditional massage (60)**, **Foot reflexology (60)**, Deep tissue massage (60), Aromatherapy massage (60), Head and shoulder massage (30), Sports massage (60), Prenatal massage (60), Postnatal massage (90) |
| Makeup Artist | **Event makeup (60)**, **Bridal makeup (120)**, Engagement makeup (90), Graduation makeup (60), Makeup trial (90), Hair styling (45), Hijab styling (30), Makeup class (120) |
| Tattoo Studio | **Consultation (30)**, **Small tattoo (60)**, Medium tattoo (120), Large tattoo session (240), Touch-up (60), Cover-up session (180) |
| Wellness Centre (new) | **Wellness consultation (30)**, Body massage (60), Foot reflexology (60), Cupping / bekam (45), Sauna session (30), Stretching session (45), Yoga class (60), Meditation session (45) |

Rules:

- Owners with several types see each service only once, with at most three ticked in advance in total.
- Service groups: Men, Women, Kids, Face, Nails, Body, Makeup, Tattoo and Wellness. A shop gets only the groups that fit its business types.
- Each ready-made service has a permanent key, such as `nails.gel_manicure`. It is saved with the service and survives renaming, so search and reports can compare shops.
- Names are translated into English, Malay and Chinese, and saved in the language the owner used during setup.
- New services can launch without pictures: the current code already handles a missing one.
- Check that ticked services fit within the signup package's service limit.

## 6. Data to store

### `business_branches`: new columns

| Column | Type | Purpose |
|---|---|---|
| `google_place_id` | string, nullable | Better directions |
| `location_source` | string, nullable | `gps`, `search` or `manual` |
| `location_confirmed_at` | timestamp, nullable | The owner confirmed the pin |
| `service_radius_km` | small integer, nullable | Travelling owners only |
| `closed_days` | JSON, nullable | Weekdays, 0 to 6. `null` = not asked, `[]` = open every day |

Do not calculate `closed_days` from staff off days alone: one person can be off while the shop is open, and an owner who works alone may have no staff schedule.

Already there: `latitude`, `longitude`, address lines, `city`, `state_id`, `postcode`, `phone`. Use `address_line_2` for unit or landmark.

### `branch_listings`: new table, one row per branch

`branch_id` (unique), `status`, `description`, `audience`, `facilities`, `payment_methods`, `languages`, `consent_at`, `consent_by`, `consent_version`, `submitted_at`, `reviewed_at`, `reviewed_by`, `review_reasons`, `review_note`, `published_at`, `needs_recheck`

`paused_by` (`owner` or `remaken`) decides who may resume.

### `branch_photos`: new table

`branch_id`, `path`, `is_cover`

### `services`: new column

`standard_key`, nullable and indexed. Empty for services the owner typed.

### `business_onboardings`: new columns

A completion time for each step, to show where owners stop.

### Business types

Add "Wellness Centre", and check that the live database has the other eight types.

## 7. Approval

| Status | Meaning | Next |
|---|---|---|
| Draft | Checklist not finished | Owner submits |
| Waiting | In the review list | Approve or ask for changes |
| Needs changes | Owner sees the reasons | Owner submits again |
| Live | Visible to customers | Pause |
| Paused | Hidden by the owner or Remaken | Resume. The owner cannot undo a pause by Remaken |

A shop is visible only if its listing is Live **and** its business and branch are both active.

**Review screen (super admin):** list of waiting shops, oldest first; photos, map pin, services and prices; Approve, or Ask for changes with ready-made reasons:

- Photo is unclear or not of the shop
- Location looks wrong
- Shop name is not suitable
- Prices look wrong
- We need a licence or registration document

**Changes after approval:** prices, hours and description update at once. A new name, new photos or a moved pin stay visible but mark the shop for another check.

**Messages:** tell the owner on the dashboard and by WhatsApp. Messages that Remaken starts on WhatsApp usually need a pre-approved template, so apply early.

**Extra checks:** massage, spa, wellness and tattoo businesses may need licences, depending on the state and local council. Get advice before deciding which documents to request.

## 8. Privacy and security: fix before launch

Items 1 to 4 are fixed in the backend and covered by `tests/Feature/BranchSafetyTest.php`. Items 5 and 6 are built with the listing page (`BranchListingTest.php`); the consent wording still needs a PDPA check.

1. **Branch access (fixed).** Only the owner, a super admin or active staff with `can_edit_branches` can add or change a branch. Only people who belong to the business can view its branch list.
2. **Travelling owners' home addresses (fixed).** Customers get the city only, in coupons, visits and points history. New customer-facing APIs must use `BusinessBranch::hidesAddress()` too.
3. **Staff check-in distance (fixed).** 100 m for new shops, no limit for travelling businesses. A distance that a shop has already saved is kept.
4. **Absence minutes (fixed).** Saving a branch without `attendance_close_minutes` keeps the saved value. New shifts use 30. Values already reset to 0 must be corrected by hand.
5. **Consent.** Store when, by whom and which wording was accepted. Owners can pause their listing at any time. Have the wording checked against the PDPA.
6. **Photos.** Accept only images, limit their size, and remove hidden location data from the files.

## 9. Google Maps setup

- Services: Maps JavaScript API and Places API (New). Add Geocoding API to turn a phone location into an address.
- Limit search to Malaysia.
- Use a browser key restricted to your domains and these APIs. Use separate keys for the website and mobile apps.
- Set a budget alert and daily limits. Check current prices before launch.
- Load the map only on the location step, and use search session tokens to control cost.
- Match Google's state names to the `states` table, including Kuala Lumpur, Putrajaya, Labuan, Penang / Pulau Pinang and Malacca / Melaka.
- Google limits how long some of its map data may be stored. Place IDs may be kept; check the terms for coordinates and addresses taken from search.
- Directions need no key: `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`, plus `destination_place_id` if available.

## 10. API changes

| Endpoint | Change |
|---|---|
| `PUT /business-onboarding/{id}/branch` | Accept pin, place ID, source and radius |
| `GET /business-onboarding/{id}` | Return the new fields, services for every type and the listing checklist |
| `PUT /business-onboarding/{id}/services` | Save `standard_key` |
| `GET`, `PUT /branches/{id}/listing` | New: read and save listing details and closing days |
| `POST /branches/{id}/listing/submit`, `/pause`, `/resume` | New |
| `POST /branches/{id}/listing/photos`, `DELETE .../{photoId}`, `PUT .../{photoId}/cover` | New: add, remove and choose the banner |
| `GET /admin/super-admin/listings`, `/{id}` | New: review list and details |
| `POST /admin/super-admin/listings/{id}/approve`, `/request-changes`, `/pause`, `/resume` | New |

`PUT /branches/{id}` must keep the new location fields and closing days when an older mobile app version does not send them.

Later, for the marketplace: `GET /marketplace/shops` (near me, type, service, open now) and `GET /marketplace/shops/{id}`.

## 11. Order of work

Each phase can be released separately.

| Phase | Work | Finished when |
|---|---|---|
| 0. Safety (done) | Section 8, items 1 to 4 | An owner cannot change another shop; travelling owners' addresses are not returned to customers |
| 1. Services (done) | All nine types, new groups, `standard_key`, translations | Every type gets a useful ready-made list |
| 2. Location | Google setup, new columns, map step, same map on the web Branches page and the mobile branch screen | A shop can be pinned on a phone, and setup still works without the map |
| 3. Easier setup | Help button, wording, saved prices, step times | A reload loses nothing, and you can see where owners stop |
| 4. Listing | Tables, photos, closing days, checklist, preview, consent | An owner can send a shop for approval |
| 5. Approval | Review screen, statuses, messages | Remaken can approve or return a shop |
| 6. Owner test | 3 to 5 real owners, different types, their own phones, no help given | Most finish alone; fix what stopped the others |
| **Launch to shops** | | |
| 7. Marketplace | Customer app, then website | Customers can find approved shops, get directions and open WhatsApp |

Prepare these early, because they depend on others: Google billing account, WhatsApp message templates, consent wording and licence advice.

## 12. What to measure

- Owners who start and finish each setup step
- Time from signup to setup finished, and to live
- Checklist item most often missing
- Reasons shops are sent back
- Shops by type, city and state
- Most common services and price ranges by area, using `standard_key`

First targets to test: 80% of owners finish setup, and half of those send their shop for approval within 7 days. Adjust them after the owner test.

## 13. Still to decide

1. Who at Remaken will approve shops, and how quickly? Suggested promise: one working day.
2. Can every package be listed on the marketplace? Suggested: yes at launch, to build up the number of shops.
3. What happens to a listing when the trial or subscription ends? Suggested: hide it after a 7-day grace period.
