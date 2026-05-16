import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Text } from './Text';
import { colors, radius, spacing, shadows } from '@/theme';
import {
  chatStream,
  type AgentMessage,
  type AgentToolCall,
} from '@/api/agent';
import { useRoleStore } from '@/store/role';
import { isVoiceSupported, startVoice, type VoiceSession } from '@/lib/voice';

interface ChatProps {
  persona: 'diner' | 'waiter' | 'manager';
  greeting: string;
  suggestions: string[];
  accent?: string;
}

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: AgentToolCall[];
  /** While true, an assistant message is still streaming. */
  streaming?: boolean;
}

interface MenuItemPreview {
  id: string;
  name: string;
  description?: string | null;
  price?: number;
  imageUrl?: string | null;
}

interface OrderReceipt {
  orderNumber: string;
  total: number;
  status: string;
  items: { name: string; quantity: number; lineTotal: number }[];
}

function receiptFromToolCalls(toolCalls?: AgentToolCall[]): OrderReceipt | null {
  if (!toolCalls?.length) return null;
  // Take the latest successful create_order in the message.
  for (let i = toolCalls.length - 1; i >= 0; i--) {
    const tc = toolCalls[i];
    if (tc.name !== 'create_order') continue;
    const out = tc.output as any;
    if (out && out.success === true && out.orderNumber) {
      return {
        orderNumber: String(out.orderNumber),
        total: Number(out.total ?? 0),
        status: String(out.status ?? 'PLACED'),
        items: Array.isArray(out.items)
          ? out.items.map((it: any) => ({
              name: String(it.name ?? ''),
              quantity: Number(it.quantity ?? 1),
              lineTotal: Number(it.lineTotal ?? 0),
            }))
          : [],
      };
    }
  }
  return null;
}

function previewsFromToolCalls(toolCalls?: AgentToolCall[], text?: string): MenuItemPreview[] {
  if (!toolCalls?.length) return [];

  // Collect every menu item the agent's tool calls returned this turn.
  const seen = new Set<string>();
  const all: MenuItemPreview[] = [];
  for (const tc of toolCalls) {
    if (tc.name !== 'search_menu' && tc.name !== 'get_menu_item') continue;
    const out_ = tc.output;
    const items = Array.isArray(out_) ? out_ : out_ ? [out_] : [];
    for (const it of items as any[]) {
      if (!it || typeof it !== 'object' || !it.id || seen.has(it.id)) continue;
      if (!it.imageUrl) continue;
      seen.add(it.id);
      all.push({
        id: it.id,
        name: it.name,
        description: it.description,
        price: typeof it.price === 'number' ? it.price : undefined,
        imageUrl: it.imageUrl,
      });
    }
  }

  // If we have the assistant's text, narrow to items the model actually mentioned —
  // search results are paginated, but the chat preview should track the conversation,
  // not the database query.
  const lowered = (text ?? '').toLowerCase();
  if (lowered) {
    const mentioned = all.filter((p) => p.name && lowered.includes(p.name.toLowerCase()));
    if (mentioned.length > 0) return mentioned.slice(0, 6);
  }

  // No text yet (still streaming) or no name matches → show nothing rather than
  // surfacing items the assistant didn't recommend.
  return [];
}

export function Chat({ persona, greeting, suggestions, accent = colors.terracotta }: ChatProps) {
  const router = useRouter();
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const tableId = useRoleStore((s) => s.tableId);
  const tableName = useRoleStore((s) => s.tableName);
  const [messages, setMessages] = useState<ChatItem[]>([
    { id: 'greet', role: 'assistant', content: greeting },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const voiceRef = useRef<VoiceSession | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
  }, [messages, busy, activeTool]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy || !restaurantId) return;

    const userItem: ChatItem = { id: `${Date.now()}-u`, role: 'user', content: trimmed };
    const assistantId = `${Date.now()}-a`;
    setMessages((m) => [
      ...m,
      userItem,
      { id: assistantId, role: 'assistant', content: '', streaming: true, toolCalls: [] },
    ]);
    setInput('');
    setBusy(true);
    setActiveTool(null);

    const history: AgentMessage[] = messages
      .filter((m) => m.id !== 'greet')
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      await chatStream({
        persona,
        restaurantId,
        message: trimmed,
        history,
        tableId: tableId ?? undefined,
        tableName: tableName ?? undefined,
        onEvent: (event) => {
          if (event.type === 'tool_start') {
            setActiveTool(event.name);
          } else if (event.type === 'tool_end') {
            setActiveTool(null);
            setMessages((m) =>
              m.map((it) =>
                it.id === assistantId
                  ? {
                      ...it,
                      toolCalls: [
                        ...(it.toolCalls ?? []),
                        { name: event.name, input: undefined, output: event.output },
                      ],
                    }
                  : it,
              ),
            );
          } else if (event.type === 'token') {
            setMessages((m) =>
              m.map((it) =>
                it.id === assistantId ? { ...it, content: it.content + event.text } : it,
              ),
            );
          } else if (event.type === 'done') {
            setMessages((m) =>
              m.map((it) =>
                it.id === assistantId
                  ? { ...it, content: event.reply || it.content, streaming: false, toolCalls: event.toolCalls }
                  : it,
              ),
            );
          } else if (event.type === 'error') {
            setMessages((m) =>
              m.map((it) =>
                it.id === assistantId ? { ...it, content: `⚠️ ${event.message}`, streaming: false } : it,
              ),
            );
          }
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      setMessages((m) =>
        m.map((it) =>
          it.id === assistantId ? { ...it, content: `⚠️ ${message}`, streaming: false } : it,
        ),
      );
    } finally {
      setBusy(false);
      setActiveTool(null);
    }
  };

  const toggleVoice = () => {
    if (listening) {
      voiceRef.current?.stop();
      voiceRef.current = null;
      setListening(false);
      return;
    }
    if (!isVoiceSupported()) {
      setMessages((m) => [
        ...m,
        {
          id: `${Date.now()}-voicewarn`,
          role: 'assistant',
          content: 'Voice input requires a desktop browser (Chrome/Edge/Safari) for now.',
        },
      ]);
      return;
    }
    setListening(true);
    voiceRef.current = startVoice({
      onResult: (text, isFinal) => {
        setInput(text);
        if (isFinal) {
          setListening(false);
          voiceRef.current = null;
          send(text);
        }
      },
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((m) => (
          <Bubble key={m.id} item={m} accent={accent} />
        ))}
        {activeTool && (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm }}>
            <View style={[styles.toolPill, { backgroundColor: accent + '22' }]}>
              <Ionicons name="construct-outline" size={11} color={accent} />
              <Text variant="small" style={{ marginLeft: 4, color: accent }}>
                {activeTool}…
              </Text>
            </View>
          </View>
        )}
        {busy && messages[messages.length - 1]?.streaming && messages[messages.length - 1]?.content === '' && (
          <TypingDots accent={accent} />
        )}
        {messages.length === 1 && (
          <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
            <Text variant="caption" color="smoke" style={{ marginBottom: 4 }}>
              Try asking:
            </Text>
            {suggestions.map((s) => (
              <Pressable
                key={s}
                onPress={() => send(s)}
                style={({ pressed }) => [
                  styles.suggestion,
                  { borderColor: accent, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Ionicons name="sparkles" size={14} color={accent} />
                <Text variant="caption" color="charcoal" style={{ flex: 1, marginLeft: spacing.sm }}>
                  {s}
                </Text>
                <Ionicons name="arrow-forward" size={14} color={colors.smoke} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[styles.composer, shadows.sm]}>
        <Pressable
          onPress={toggleVoice}
          style={[
            styles.micBtn,
            { backgroundColor: listening ? colors.terracotta : colors.sand },
          ]}
        >
          <Ionicons
            name={listening ? 'mic' : 'mic-outline'}
            size={20}
            color={listening ? colors.ivory : colors.charcoal}
          />
        </Pressable>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={listening ? 'Listening…' : 'Ask anything…'}
          placeholderTextColor={colors.mist}
          onSubmitEditing={() => send(input)}
          returnKeyType="send"
          editable={!busy}
          style={styles.input}
        />
        <Pressable
          onPress={() => send(input)}
          disabled={!input.trim() || busy}
          style={[
            styles.sendBtn,
            {
              backgroundColor: input.trim() ? accent : colors.mist,
              opacity: busy ? 0.6 : 1,
            },
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.ivory} />
          ) : (
            <Ionicons name="send" size={18} color={colors.ivory} />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ item, accent }: { item: ChatItem; accent: string }) {
  const isUser = item.role === 'user';
  return (
    <View
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        marginBottom: spacing.md,
        maxWidth: '85%',
      }}
    >
      {!isUser && (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="sparkles" size={12} color={colors.ivory} />
          </View>
          <Text variant="small" color="smoke" style={{ marginLeft: 6 }}>
            AI
          </Text>
        </View>
      )}
      {item.content !== '' && (
        <View
          style={{
            backgroundColor: isUser ? accent : colors.paper,
            borderRadius: radius.lg,
            borderTopRightRadius: isUser ? 4 : radius.lg,
            borderTopLeftRadius: !isUser ? 4 : radius.lg,
            padding: spacing.md,
            borderWidth: isUser ? 0 : 1,
            borderColor: colors.border,
          }}
        >
          <MarkdownText
            text={item.content}
            color={isUser ? colors.ivory : colors.ink}
            streaming={item.streaming}
          />
        </View>
      )}
      {item.toolCalls && item.toolCalls.length > 0 && (
        <View style={{ marginTop: 6, gap: 4, flexDirection: 'row', flexWrap: 'wrap' }}>
          {item.toolCalls.map((t, i) => (
            <View key={i} style={styles.toolPill}>
              <Ionicons name="checkmark-circle" size={11} color={colors.success} />
              <Text variant="small" color="smoke" style={{ marginLeft: 4 }}>
                {t.name}
              </Text>
            </View>
          ))}
        </View>
      )}
      {(() => {
        const previews = previewsFromToolCalls(item.toolCalls, item.content);
        if (previews.length === 0) return null;
        return <MenuPreviewStrip items={previews} />;
      })()}
      {(() => {
        const receipt = receiptFromToolCalls(item.toolCalls);
        if (!receipt) return null;
        return <OrderReceiptCard receipt={receipt} />;
      })()}
    </View>
  );
}

/**
 * Lightweight markdown renderer for chat bubbles. Handles:
 *   **bold**           → bold span
 *   *italic*           → italic span
 *   `code`             → inline code (mono-ish)
 *   leading "- " / "* " / "• " → bullet line
 *   blank lines        → paragraph spacing
 *   newlines           → line breaks
 *
 * Deliberately tiny — covers what small models actually emit, no heavy deps.
 */
function MarkdownText({ text, color, streaming }: { text: string; color: string; streaming?: boolean }) {
  const lines = text.split('\n');
  return (
    <View>
      {lines.map((line, idx) => {
        // Empty line → small spacer
        if (line.trim() === '') {
          return <View key={idx} style={{ height: 6 }} />;
        }

        // Bullet line
        const bulletMatch = line.match(/^\s*([-*•])\s+(.*)$/);
        if (bulletMatch) {
          return (
            <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 2 }}>
              <Text style={{ color, lineHeight: 22, marginRight: 6, marginLeft: 4 }}>•</Text>
              <Text style={{ color, lineHeight: 22, flex: 1 }}>
                {renderInline(bulletMatch[2], color)}
                {streaming && idx === lines.length - 1 && <Text style={{ opacity: 0.5 }}>▍</Text>}
              </Text>
            </View>
          );
        }

        // Regular line
        return (
          <Text key={idx} style={{ color, lineHeight: 22 }}>
            {renderInline(line, color)}
            {streaming && idx === lines.length - 1 && <Text style={{ opacity: 0.5 }}>▍</Text>}
          </Text>
        );
      })}
    </View>
  );
}

function renderInline(text: string, color: string): React.ReactNode {
  // Split on **bold**, *italic*, and `code` while preserving the delimiters in capture groups.
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length >= 4) {
      return (
        <Text key={i} style={{ color, fontWeight: '700' }}>
          {tok.slice(2, -2)}
        </Text>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length >= 3) {
      return (
        <Text key={i} style={{ color, fontStyle: 'italic' }}>
          {tok.slice(1, -1)}
        </Text>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length >= 3) {
      return (
        <Text
          key={i}
          style={{
            color,
            fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
            backgroundColor: 'rgba(0,0,0,0.05)',
            paddingHorizontal: 4,
            borderRadius: 4,
          }}
        >
          {tok.slice(1, -1)}
        </Text>
      );
    }
    return <Text key={i} style={{ color }}>{tok}</Text>;
  });
}

function OrderReceiptCard({ receipt }: { receipt: OrderReceipt }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/(diner)/orders')}
      style={({ pressed }) => [
        {
          marginTop: spacing.sm,
          marginHorizontal: -spacing.lg,
          backgroundColor: colors.successSoft,
          borderRadius: radius.lg,
          borderWidth: 1.5,
          borderColor: colors.success,
          padding: spacing.md,
          opacity: pressed ? 0.95 : 1,
        },
        shadows.sm,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm }}>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: colors.success,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="checkmark" size={18} color={colors.ivory} />
        </View>
        <View style={{ flex: 1, marginLeft: spacing.sm }}>
          <Text variant="caption" color="success" style={{ letterSpacing: 1, fontSize: 11 }}>
            ORDER PLACED
          </Text>
          <Text variant="bodyBold" color="ink">
            {receipt.orderNumber}
          </Text>
        </View>
        <View
          style={{
            backgroundColor: colors.success,
            paddingHorizontal: spacing.sm,
            paddingVertical: 4,
            borderRadius: radius.pill,
          }}
        >
          <Text variant="small" color="ivory" style={{ fontWeight: '700' }}>
            {receipt.status}
          </Text>
        </View>
      </View>

      <View style={{ gap: 4, marginBottom: spacing.sm }}>
        {receipt.items.slice(0, 6).map((it, idx) => (
          <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption" color="charcoal" style={{ flex: 1 }}>
              {it.quantity}× {it.name}
            </Text>
            <Text variant="caption" color="charcoal">
              JD {it.lineTotal.toFixed(2)}
            </Text>
          </View>
        ))}
        {receipt.items.length > 6 && (
          <Text variant="small" color="smoke">
            and {receipt.items.length - 6} more…
          </Text>
        )}
      </View>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTopWidth: 1,
          borderTopColor: colors.success,
          paddingTop: spacing.sm,
        }}
      >
        <Text variant="caption" color="charcoal">
          Total
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text variant="price" color="success">
            JD {receipt.total.toFixed(2)}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.success} style={{ marginLeft: spacing.sm }} />
        </View>
      </View>
      <Text variant="small" color="smoke" align="center" style={{ marginTop: 6 }}>
        Tap to track this order
      </Text>
    </Pressable>
  );
}

function MenuPreviewStrip({ items }: { items: MenuItemPreview[] }) {
  const router = useRouter();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginTop: spacing.sm, marginHorizontal: -spacing.lg }}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}
    >
      {items.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => router.push({ pathname: '/(diner)/item/[id]', params: { id: p.id } })}
          style={({ pressed }) => [
            {
              width: 160,
              backgroundColor: colors.paper,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
              overflow: 'hidden',
              opacity: pressed ? 0.9 : 1,
            },
            shadows.sm,
          ]}
        >
          {p.imageUrl && (
            <Image source={{ uri: p.imageUrl }} style={{ width: '100%', height: 100 }} contentFit="cover" />
          )}
          <View style={{ padding: spacing.sm }}>
            <Text variant="caption" color="ink" numberOfLines={1}>
              {p.name}
            </Text>
            {typeof p.price === 'number' && (
              <Text variant="small" color="terracotta" style={{ marginTop: 2 }}>
                JD {p.price.toFixed(2)}
              </Text>
            )}
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function TypingDots({ accent }: { accent: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm }}>
      <ActivityIndicator size="small" color={accent} />
      <Text variant="caption" color="smoke" style={{ marginLeft: 6 }}>
        thinking…
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.ivory,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: colors.cream,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.sand,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
});
