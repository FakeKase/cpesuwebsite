# Documents

The PDFs on the Documents page. Each one is listed in `documents.json`.
The site reads each file's size itself.

## Add a form (no code needed)

1. On GitHub, open this `documents` folder and choose **Add file → Upload files**.
2. Upload the PDF. Give it a short English name with no spaces, such as `room-booking.pdf`.
3. Choose **Create a new branch** and **Propose changes**.
4. In the same branch, open `documents.json` and click the pencil to edit it.
   Add an entry inside `"documents"`, with a comma after the entry before it:

   ```json
   {
     "title": "แบบขอใช้ห้อง",
     "category": "แบบหนังสือ",
     "file": "room-booking.pdf"
   }
   ```

   - `title` is the Thai name people see. The download is saved under this name.
   - `category` must be one of the names in `"categories"`. To add a category,
     add its name there too.
   - `file` must match the uploaded file name exactly.
5. Commit to the same branch, then open a pull request. Once it's merged, the
   form appears on the site after the next deploy.

## Replace or remove a form

- **Replace:** upload the new PDF under the same file name. The list stays the same.
- **Remove:** delete the PDF and its entry in `documents.json`.

If a file is listed but missing, the page shows an error when someone taps it.
