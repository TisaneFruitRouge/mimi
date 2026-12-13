-- Only addresses actually present on this copy (normally the one in Sent).
ALTER TABLE mail_messages ADD COLUMN bcc_json TEXT NOT NULL DEFAULT '[]';
