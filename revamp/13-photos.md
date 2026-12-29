# Photos: the shared pipeline

Posts on the social board (up to 4 photos, optional) and marketplace listings (1 to 4 photos, required) use the **same** upload and check. Build it once on Dec 26 for the social board, then reuse it for the marketplace. Requirements SO-19, MK-2, SM-3, SM-7, MK-N2, SO-N3.

Private chats have **no photos**. A profile can have one, since Dec 28, 2026: cropped square, with the same checks.

## The photo check: no service for now

SM-3 (a Must) refuses photos an automatic check marks as **sexual or violent**, before anyone can see them. **Decided Dec 18, 2026: there is no checking service for now** (solo project, no budget).

Build the whole pipeline anyway, with the check behind one interface so a checker can be plugged in later. The developer still has to pick how photos ship:

| Option | Cost | Consequence |
| --- | --- | --- |
| A. A free open-source image classifier run inside the service | Server memory and CPU only | Keeps SM-3. Accuracy is lower than paid services |
| B. Publish photos unchecked; rely on reports, blocking and the removal form | Nothing | Breaks SM-3. Harmful photos stay up until 3 students report them. Apple asks apps with user content for a way to filter objectionable material, so this risks rejection |
| C. No photos: posts text only, listings without photos | Nothing | Keeps SM-3 trivially. Changes SO-19 and MK-2 (listings require 1 to 4 photos) |

**Decided Dec 18, 2026: option B.** Photos publish unchecked. The check stays behind its interface with a pass-through implementation, so a checker (option A) can be plugged in later, for example if App Store review asks for one.

## Flow

1. **On the phone:** shrink each photo to at most **200 KB**, plus a thumbnail of at most **20 KB**. Strip location and camera data from the file.
2. The app sends the photos **to the service** (Social or Marketplace), **never straight to storage.**
3. **On the service**, for each photo:
   - check its size and type;
   - compute the file hash;
   - ask Accounts whether the hash is on the image removal list (SM-7) and refuse it if so;
   - run the photo check (SM-3) and refuse it if marked sexual or violent.
4. Only when every photo passes: store them, save the post or listing, and record each photo's file path and hash (`social.post_photo` or `marketplace.listing_photo`, position 1 to 4).
5. If a photo is refused, say **which one** and keep the draft: "Photo 2 can't be posted. Remove it or choose another." (`Refused`).

## Storage

- **Files on the developer's server** (decided Dec 18, 2026: no Supabase), on a Docker volume, named by random ID. At 200 KB plus a small thumbnail, **capped at 10 GB** (decided Dec 18, 2026), about 45,000 photos. Past the cap, uploads are refused (`photo_storage_full`) and text still posts.
- **Served only through the Social and Marketplace services**, which check the session and whether the viewer may see the item. Never served straight from the gateway.
- Back the folder up with the database.

## Deleting

- Deleting a post deletes its photo files.
- Listing photos are deleted **30 days after a sale**.
- Hidden items' photos go when the item is deleted, 30 days after hiding.
- Account deletion removes every photo of that student.
- An image removal request (SM-7) takes down every photo with that hash **at once**, in both services. Only exact copies (the same hash) match.

## On the phone

- Load each photo **only as it comes into view** (feed, marketplace grid).
- Show thumbnails in lists and the full photo only on the post or listing.

## Done when

- A photo over the limits is shrunk on the phone before sending.
- With a refusing check plugged in for the test, a refused photo is never visible and the draft keeps the rest. With the pass-through check, photos publish.
- A photo whose hash is on the removal list is refused.
- Deleting a post removes its files from storage.
