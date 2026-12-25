//! Tests of the state of a session. The updates run one by one on a recorded snapshot, and the recordings of Claude Code
//! and Pi replay through them. The [tests of the topic](crate::topic::tests) follow a session on a connection.

pub mod recordings;
pub mod support;
mod updates;
