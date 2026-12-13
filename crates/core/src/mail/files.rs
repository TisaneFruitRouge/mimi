//! Which files an email has, and finding out when that isn't known yet.
//!
//! Only names are kept (`mail_messages.attachments`); a file itself is fetched when it's
//! opened, by its place in the list. So listing and fetching use the same rule (`of`),
//! and the rule may only ever add files at the end: the place of a file already listed
//! (in the database, in a draft the assistant made) must keep meaning that file.
//!
//! The list isn't known (`files_known = 0`, migration 0035) for mail too large to copy,
//! of which only the headers were, and for mail copied under an older rule. It's read
//! from the server when the conversation is opened, or read by the assistant (`learn`).

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use mail_parser::{Message, MessagePart, MimeHeaders, PartType};
use mimi_protocol::MailThreadDetail;

use super::{parse, store};
use crate::AppState;

/// Most file names kept per message.
pub const MAX_NAMES: usize = 100;
/// After the server couldn't give a message, how long opening its conversation again
/// doesn't ask for it.
const RETRY_AFTER: Duration = Duration::from_secs(5 * 60);

/// Parts that make mail work, not files anyone attached (when they have no name).
const MACHINERY: &[&str] = &[
    "application/pgp-encrypted",
    "application/pgp-signature",
    "application/pkcs7-signature",
    "application/x-pkcs7-signature",
    "message/delivery-status",
    "message/disposition-notification",
    "message/feedback-report",
    "message/global-delivery-status",
    "message/global-disposition-notification",
    "message/global-headers",
];

/// A message's files with their names, in the order they're listed and fetched: those
/// the sender named, then the ones added to the rule since (see above), which are files
/// without a name, and named text meant to be shown in the message that Mimi doesn't
/// show (it shows the first text and the first HTML part).
pub fn of<'a>(msg: &'a Message<'a>) -> Vec<(String, &'a MessagePart<'a>)> {
    let named = msg
        .attachments()
        .filter_map(|p| Some((p.attachment_name()?.to_owned(), p)));
    let added = msg.parts.iter().enumerate().filter_map(|(i, p)| {
        let i = i as u32;
        if msg.attachments.contains(&i) {
            return match p.attachment_name() {
                Some(_) => None,
                None => Some((name_of(p)?, p)),
            };
        }
        let shown = [msg.text_body.first(), msg.html_body.first()].contains(&Some(&i));
        let text = matches!(p.body, PartType::Text(_) | PartType::Html(_));
        (text && !shown)
            .then(|| p.attachment_name())
            .flatten()
            .map(|name| (name.to_owned(), p))
    });
    named.chain(added).collect()
}

/// What to call a part that's a file: its own name, else one made from what it is.
/// `None` when it has no name and isn't something anyone attached.
pub fn name_of(part: &MessagePart) -> Option<String> {
    if let Some(name) = part.attachment_name() {
        return Some(name.to_owned());
    }
    if let PartType::Message(inner) = &part.body {
        return Some(match inner.subject().map(plain).as_deref() {
            None | Some("") => "Attached email.eml".to_owned(),
            Some(subject) => format!("{subject}.eml"),
        });
    }
    let kind = content_type(part).to_ascii_lowercase();
    let attached = part
        .content_disposition()
        .is_some_and(|d| d.is_attachment());
    let file = match kind.split('/').next().unwrap_or_default() {
        "multipart" => false,
        // Other versions of the text (calendar, AMP), a returned mail's headers…
        "text" => attached,
        // One with a content id is shown in the text.
        "image" => attached || part.content_id().is_none(),
        _ => !MACHINERY.contains(&kind.as_str()),
    };
    file.then(|| made_up_name(&kind))
}

/// Only well-known document types get an ending: a file without one is never opened,
/// only saved (the apps' `is_program`).
fn made_up_name(kind: &str) -> String {
    let ending = match kind {
        "application/pdf" => ".pdf",
        "application/zip" | "application/x-zip-compressed" => ".zip",
        "application/msword" => ".doc",
        "application/vnd.ms-excel" => ".xls",
        "application/vnd.ms-powerpoint" => ".ppt",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" => ".docx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" => ".xlsx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation" => ".pptx",
        "application/vnd.oasis.opendocument.text" => ".odt",
        "application/vnd.oasis.opendocument.spreadsheet" => ".ods",
        "application/rtf" | "text/rtf" => ".rtf",
        "application/ics" | "text/calendar" => ".ics",
        "text/plain" => ".txt",
        "text/csv" => ".csv",
        "text/vcard" | "text/x-vcard" => ".vcf",
        "image/jpeg" | "image/jpg" => ".jpg",
        "image/png" => ".png",
        "image/gif" => ".gif",
        "image/webp" => ".webp",
        "image/heic" => ".heic",
        "image/tiff" => ".tiff",
        "audio/mpeg" => ".mp3",
        "audio/mp4" | "audio/x-m4a" => ".m4a",
        "audio/wav" | "audio/x-wav" => ".wav",
        "video/mp4" => ".mp4",
        "video/quicktime" => ".mov",
        _ => "",
    };
    let name = match kind.starts_with("image/") {
        true => "Picture",
        false => "Attachment",
    };
    format!("{name}{ending}")
}

/// A subject as part of a file name.
fn plain(subject: &str) -> String {
    let clean: String = subject
        .chars()
        .filter(|c| !c.is_control())
        .map(|c| if matches!(c, '/' | '\\') { '-' } else { c })
        .take(80)
        .collect();
    clean.trim().to_owned()
}

/// A part's type as the sender labelled it, e.g. "application/pdf".
pub fn content_type(part: &MessagePart) -> String {
    part.content_type()
        .map(|c| match c.subtype() {
            Some(sub) => format!("{}/{sub}", c.ctype()),
            None => c.ctype().to_owned(),
        })
        .unwrap_or_else(|| "application/octet-stream".to_owned())
}

// --- Finding out ------------------------------------------------------------------------

/// Messages being read from the server, each by one task at a time (a large one isn't
/// fetched twice), with when the last try failed.
#[derive(Default)]
pub struct Learning(Mutex<HashMap<i64, Arc<tokio::sync::Mutex<Option<Instant>>>>>);

impl Learning {
    fn entry(&self, message: i64) -> Arc<tokio::sync::Mutex<Option<Instant>>> {
        let mut all = self.0.lock().unwrap_or_else(|e| e.into_inner());
        all.entry(message).or_default().clone()
    }

    fn done(&self, message: i64) {
        let mut all = self.0.lock().unwrap_or_else(|e| e.into_inner());
        all.remove(&message);
    }
}

/// Reads what isn't known about a message (its files, its HTML) from the server, and
/// keeps it. Returns whether anything was read. With `again`, it's tried even if it
/// failed a moment ago.
pub async fn learn(state: &AppState, message: i64, again: bool) -> Result<bool, String> {
    let entry = state.mail.learning.entry(message);
    let mut failed = entry.lock().await;
    let known = state
        .db
        .call(move |c| store::is_known(c, message))
        .await
        .map_err(|e| e.to_string())?;
    if known {
        state.mail.learning.done(message);
        return Ok(false);
    }
    if !again && failed.is_some_and(|at| at.elapsed() < RETRY_AFTER) {
        return Ok(false);
    }
    let raw = match super::source(state, message).await {
        Ok(raw) => raw,
        Err(e) => {
            *failed = Some(Instant::now());
            return Err(e);
        }
    };
    // One that can't be read is known to have nothing to show, so it isn't tried again.
    let reading = tokio::task::spawn_blocking(move || parse::parse(&raw));
    let parsed = match tokio::time::timeout(super::sync::PARSE_TIMEOUT, reading).await {
        Ok(Ok(parsed)) => parsed,
        _ => None,
    };
    if parsed.is_none() {
        tracing::warn!(message, "couldn't read an email fetched from the server");
    }
    let changed = state
        .db
        .call(move |c| {
            let tx = c.transaction()?;
            let changed = store::learned(&tx, message, parsed.as_ref())?;
            tx.commit()?;
            Ok(changed)
        })
        .await
        .map_err(|e| e.to_string())?;
    state.mail.learning.done(message);
    if changed {
        super::changed(state);
    }
    Ok(true)
}

/// Finds out the files of a conversation's messages where they aren't known, newest
/// first. Stops when one can't be read (the server is most likely out of reach); opening
/// the conversation again goes on from there. Returns whether anything was read.
pub async fn learn_thread(state: &AppState, detail: &MailThreadDetail) -> bool {
    let mut any = false;
    for m in detail.messages.iter().rev().filter(|m| !m.files_known) {
        match learn(state, m.id, false).await {
            Ok(read) => any |= read,
            Err(e) => {
                tracing::info!(message = m.id, "couldn't find out an email's files: {e}");
                break;
            }
        }
    }
    any
}

#[cfg(test)]
#[path = "files_tests.rs"]
mod tests;
