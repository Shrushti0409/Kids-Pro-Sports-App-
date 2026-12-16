import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { fetchFeedbackMessages, sendFeedbackMessage } from '../services/api';
import { useNotifications } from './NotificationProvider';
import { useTheme } from '../theme/ThemeContext';

export default function FeedbackConversation({ feedbackId, initiallyOpen = false }) {
  const { colors } = useTheme();
  const notify = useNotifications();
  const [expanded, setExpanded] = useState(initiallyOpen);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(initiallyOpen);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadConversation = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetchFeedbackMessages(feedbackId);
      setMessages(response?.data?.messages || response?.messages || []);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [feedbackId]);

  useEffect(() => {
    let active = true;
    if (!initiallyOpen) return () => { active = false; };
    fetchFeedbackMessages(feedbackId).then((response) => {
      if (active) {
        setMessages(response?.data?.messages || response?.messages || []);
        setError('');
      }
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [feedbackId, initiallyOpen]);

  const toggleConversation = async () => {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    await loadConversation();
  };

  const send = async () => {
    const text = message.trim();
    if (!text || saving) return;
    setSaving(true);
    try {
      const response = await sendFeedbackMessage(feedbackId, text);
      const saved = response?.data || response;
      setMessages((current) => [...current, saved]);
      setMessage('');
      setError('');
      notify('Message sent.', 'success');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Pressable onPress={toggleConversation} accessibilityRole="button">
        <Text style={[styles.toggle, { color: colors.cyan }]}>{expanded ? 'CLOSE CONVERSATION' : 'OPEN CONVERSATION'}</Text>
      </Pressable>
      {expanded ? (
        <View style={[styles.thread, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          {loading ? <ActivityIndicator color={colors.accent} /> : null}
          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.dangerText }]}>{error}</Text> : null}
          {messages.map((item) => (
            <View key={item.id} style={[styles.message, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sender, { color: colors.textMuted }]}>{item.sender_name || 'Former academy account'} · {item.sender_role || 'account'}</Text>
              <Text style={[styles.body, { color: colors.text }]}>{item.message}</Text>
            </View>
          ))}
          {!loading && messages.length === 0 && !error ? <Text style={[styles.empty, { color: colors.textMuted }]}>No conversation messages yet.</Text> : null}
          <TextInput
            accessibilityLabel="Write a conversation reply"
            editable={!saving}
            maxLength={5000}
            multiline
            onChangeText={setMessage}
            placeholder="Write a reply…"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]}
            value={message}
          />
          <Pressable
            accessibilityRole="button"
            disabled={saving || !message.trim()}
            onPress={send}
            style={[styles.sendButton, { backgroundColor: colors.accent, opacity: saving || !message.trim() ? 0.6 : 1 }]}
          >
            <Text style={{ color: colors.accentText, fontSize: 11, fontWeight: '900' }}>{saving ? 'SENDING…' : 'SEND REPLY'}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 9, marginTop: 6 },
  toggle: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  thread: { borderWidth: 1, borderRadius: 14, padding: 11, gap: 8 },
  message: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 5 },
  sender: { fontSize: 9, fontWeight: '800' },
  body: { fontSize: 12, lineHeight: 17 },
  empty: { fontSize: 11 },
  error: { fontSize: 11, lineHeight: 16 },
  input: { minHeight: 70, borderWidth: 1, borderRadius: 11, padding: 10, textAlignVertical: 'top', fontSize: 12 },
  sendButton: { minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
