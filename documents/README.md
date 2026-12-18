# Documents

The forms on the Documents page: a PDF for each one, and a Word (.docx) version
when there is one. Each form is listed in `documents.json`. The site reads each
file's size itself.

## Add a form (no code needed)

1. On GitHub, open this `documents` folder and choose **Add file → Upload files**.
2. Upload the PDF, and the Word version if there is one. Give them short English
   names with no spaces, such as `room-booking.pdf` and `room-booking.docx`.
3. Choose **Create a new branch** and **Propose changes**.
4. In the same branch, open `documents.json` and click the pencil to edit it.
   Add an entry inside `"documents"`, with a comma after the entry before it:

   ```json
   {
     "title": "แบบขอใช้ห้อง",
     "category": "แบบหนังสือ",
     "file": "room-booking.pdf",
     "docx": "room-booking.docx"
   }
   ```

   - `title` is the Thai name people see. The download is saved under this name.
   - `category` must be one of the names in `"categories"`. To add a category,
     add its name there too.
   - `file` must match the uploaded PDF's name exactly.
   - `docx` is optional: the Word version's file name. Leave the line out if there
     is no Word version (and then no comma after `file`).

5. Commit to the same branch, then open a pull request. A check called
   **Check the documents list** runs on it. If it fails, open it to see which
   entry to fix: a missing comma, a missing field, a category spelled differently
   from `"categories"`, or a file name that doesn't match.
6. Once it's merged, the form appears on the site after the next deploy.

## Replace or remove a form

- **Replace:** upload the new file under the same file name. The list stays the same.
- **Remove:** delete the PDF (and Word file) and its entry in `documents.json`.

If a file is listed but missing, the page shows an error when someone taps it.
