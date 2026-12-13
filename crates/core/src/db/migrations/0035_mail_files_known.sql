-- Whether `attachments` lists all of a message's files (`mail::files`). 0 for mail too
-- large to copy (only its headers were) and for mail stored before this column existed,
-- when files without a name and those after the 20th were left out. Filled in from the
-- server when the conversation is opened.
ALTER TABLE mail_messages ADD COLUMN files_known INTEGER NOT NULL DEFAULT 0;
