import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { colors, radius, spacing } from '../../constants/theme';

type Msg = { id: string; body: string; mine: boolean };

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');

  const appendMessage = useCallback((m: Msg) => {
    setMessages((prev) => {
      if (prev.some((x) => x.id === m.id)) return prev;
      return [...prev, m];
    });
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !id || !user?.id) return;
    const client = supabase;

    let cancelled = false;
    (async () => {
      const { data } = await client
        .from('messages')
        .select('id, body, sender_id, created_at')
        .eq('envoi_id', id)
        .order('created_at', { ascending: true });
      if (cancelled) return;
      if (!data?.length) {
        setMessages([]);
        return;
      }
      setMessages(
        data.map((row) => ({
          id: String(row.id),
          body: String(row.body),
          mine: row.sender_id === user.id,
        }))
      );
    })();

    const channel = client
      .channel(`messages-envoi-${id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `envoi_id=eq.${id}`,
        },
        (payload) => {
          const row = payload.new as { id: string; body: string; sender_id: string };
          appendMessage({
            id: String(row.id),
            body: String(row.body),
            mine: row.sender_id === user.id,
          });
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      client.removeChannel(channel);
    };
  }, [id, user?.id, appendMessage]);

  async function send() {
    if (!text.trim() || !user?.id) return;
    const body = text.trim();
    setText('');

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('messages')
        .insert({ envoi_id: id, sender_id: user.id, body })
        .select('id')
        .single();
      if (!error && data?.id) {
        appendMessage({ id: String(data.id), body, mine: true });
        return;
      }
    }

    appendMessage({ id: String(Date.now()), body, mine: true });
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={styles.ref}>
        Envoi {id} · {isSupabaseConfigured ? 'Temps réel (Supabase)' : 'Mode local (démo)'}
      </Text>
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.md }}
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.mine ? styles.bubbleMine : styles.bubbleOther,
            ]}
          >
            <Text style={item.mine ? styles.textMine : styles.textOther}>{item.body}</Text>
          </View>
        )}
      />
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Message..."
          placeholderTextColor={colors.textMuted}
        />
        <PrimaryButton title="Envoyer" onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  ref: { padding: spacing.md, color: colors.textMuted, fontSize: 12 },
  bubble: {
    maxWidth: '85%',
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.primary },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textMine: { color: '#fff' },
  textOther: { color: colors.text },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
  },
});
