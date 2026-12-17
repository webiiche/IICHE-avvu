-- Reduce database work and lock contention during simultaneous portal use.

CREATE INDEX IF NOT EXISTS idx_direct_messages_receiver_created
  ON direct_messages (receiver_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_direct_messages_sender_created
  ON direct_messages (sender_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_direct_messages_receiver_unread
  ON direct_messages (receiver_id, created_at DESC)
  WHERE read IS DISTINCT FROM true;

CREATE INDEX IF NOT EXISTS idx_group_messages_group_created
  ON group_messages (group_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_group_messages_unread
  ON group_messages (group_id, created_at DESC, sender_id);

CREATE INDEX IF NOT EXISTS idx_chat_participants_user_group
  ON chat_participants (user_id, group_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications (user_id, created_at DESC)
  WHERE read IS DISTINCT FROM true;
