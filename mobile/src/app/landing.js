import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Card, Heading, Label, Page } from '../components/UI';
import { apiConfig, fetchPublicLanding } from '../services/api';
import { useTheme } from '../theme/ThemeContext';

function mediaUri(path) {
  if (!path || !apiConfig.baseUrl) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = String(path).replace(/^\/+/, '');
  return `${apiConfig.baseUrl}/${cleanPath.startsWith('storage/') ? cleanPath : `storage/${cleanPath}`}`;
}

function ContentCard({ item }) {
  const { colors } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const uri = mediaUri(item.media_path);

  return (
    <Card style={styles.contentCard}>
      {uri && !imageFailed ? (
        <Image
          source={{ uri }}
          style={[styles.contentImage, { backgroundColor: colors.surfaceRaised }]}
          resizeMode="cover"
          onError={() => setImageFailed(true)}
          accessibilityLabel={item.title}
        />
      ) : null}
      <Text style={[styles.contentTitle, { color: colors.text }]}>{item.title}</Text>
      {item.summary ? <Text style={[styles.body, { color: colors.textMuted }]}>{item.summary}</Text> : null}
    </Card>
  );
}

function ContentSection({ title, items }) {
  const { colors } = useTheme();
  if (!items?.length) return null;
  return (
    <View style={styles.section}>
      <Label color={colors.accent}>ACADEMY STORIES</Label>
      <Heading style={styles.sectionTitle}>{title}</Heading>
      {items.map((item) => <ContentCard key={item.id || item.slug} item={item} />)}
    </View>
  );
}

export default function LandingScreen() {
  const { colors } = useTheme();
  const [landing, setLanding] = useState({ sports: [], branches: [], content: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchPublicLanding()
      .then((result) => {
        if (active) setLanding(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <Page>
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={[styles.brandMark, { backgroundColor: colors.highlight }]}>
            <Text style={[styles.brandLetters, { color: colors.highlightText }]}>KP</Text>
          </View>
          <View>
            <Text style={[styles.brandName, { color: colors.text }]}>KIDS PRO</Text>
            <Text style={[styles.brandSubtitle, { color: colors.textMuted }]}>SPORTS ACADEMY</Text>
          </View>
        </View>
        <Pressable onPress={() => router.push('/login')} accessibilityRole="button" accessibilityLabel="Sign in to the academy app" style={[styles.loginButton, { borderColor: colors.border }]}>
          <Text style={[styles.loginText, { color: colors.text }]}>SIGN IN</Text>
        </Pressable>
      </View>

      <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Label color={colors.cyan}>PLAY WITH PURPOSE</Label>
        <Heading style={styles.heroTitle}>Built to play.{'\n'}Trained to grow.</Heading>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Explore academy sports and locations, then talk with our team about the right program.
        </Text>
        <View style={styles.heroActions}>
          <Pressable onPress={() => router.push('/enquiry')} accessibilityRole="button" style={[styles.primaryButton, { backgroundColor: colors.accent }]}>
            <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>START AN ENQUIRY</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/login')} accessibilityRole="button" style={styles.secondaryButton}>
            <Text style={[styles.secondaryButtonText, { color: colors.cyan }]}>Academy login  ›</Text>
          </Pressable>
        </View>
      </View>

      {loading ? <ActivityIndicator accessibilityLabel="Loading academy information" color={colors.accent} style={styles.loader} /> : null}
      {error ? (
        <Card style={styles.stateCard}>
          <Text style={[styles.contentTitle, { color: colors.text }]}>Academy information is unavailable</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>{error}</Text>
        </Card>
      ) : null}

      {!loading && !error ? (
        <>
          <View style={styles.section}>
            <Label color={colors.accent}>FIND YOUR GAME</Label>
            <Heading style={styles.sectionTitle}>Sports and programs</Heading>
            {landing.sports.length ? (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sportList}>
                  {landing.sports.map((sport) => (
                    <View key={sport.id} style={[styles.sportChip, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                      <Text style={[styles.sportName, { color: colors.text }]}>{sport.name}</Text>
                    </View>
                  ))}
                </ScrollView>
                {landing.sports.slice(0, 6).map((sport) => (
                  <Card key={`program-${sport.id}`} style={styles.contentCard}>
                    <Text style={[styles.contentTitle, { color: colors.text }]}>{sport.name}</Text>
                    {sport.description ? <Text style={[styles.body, { color: colors.textMuted }]}>{sport.description}</Text> : null}
                    {sport.categories?.length ? (
                      <Text style={[styles.meta, { color: colors.cyan }]}>{sport.categories.map((category) => category.name).join('  ·  ')}</Text>
                    ) : null}
                  </Card>
                ))}
                {landing.sports.length > 6 ? (
                  <Text style={[styles.meta, { color: colors.textMuted }]}>Showing featured programs from {landing.sports.length} active sports.</Text>
                ) : null}
              </>
            ) : (
              <Card style={styles.stateCard}><Text style={[styles.body, { color: colors.textMuted }]}>No active sports are currently published.</Text></Card>
            )}
          </View>

          <View style={styles.section}>
            <Label color={colors.accent}>COME TRAIN WITH US</Label>
            <Heading style={styles.sectionTitle}>Academy locations</Heading>
            {landing.branches.length ? landing.branches.map((branch) => (
              <Card key={branch.id} style={styles.contentCard}>
                <Text style={[styles.contentTitle, { color: colors.text }]}>{branch.name}</Text>
                {branch.address ? <Text style={[styles.body, { color: colors.textMuted }]}>{branch.address}</Text> : null}
                {branch.contact_number ? <Text style={[styles.meta, { color: colors.cyan }]}>{branch.contact_number}</Text> : null}
                {branch.email ? <Text style={[styles.meta, { color: colors.cyan }]}>{branch.email}</Text> : null}
              </Card>
            )) : (
              <Card style={styles.stateCard}><Text style={[styles.body, { color: colors.textMuted }]}>No active locations are currently published.</Text></Card>
            )}
          </View>

          <ContentSection title="Meet the coaches" items={landing.content.coach} />
          <ContentSection title="Achievements" items={landing.content.achievement} />
          <ContentSection title="From the academy" items={landing.content.gallery} />
          <ContentSection title="Family stories" items={landing.content.testimonial} />
          <ContentSection title="Upcoming events" items={landing.content.event} />
        </>
      ) : null}

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Text style={[styles.contentTitle, { color: colors.text }]}>Ready to get started?</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>Send an enquiry to the academy team. Your information will be sent to the website and handled through its existing enquiry workflow.</Text>
        <Pressable onPress={() => router.push('/enquiry')} accessibilityRole="button" style={[styles.primaryButton, { backgroundColor: colors.accent }]}>
          <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>CONTACT THE ACADEMY</Text>
        </Pressable>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  brandLetters: { fontSize: 14, fontWeight: '900' },
  brandName: { fontSize: 13, fontWeight: '900', letterSpacing: 1.1 },
  brandSubtitle: { fontSize: 8, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
  loginButton: { minHeight: 44, borderWidth: 1, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 14 },
  loginText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  hero: { borderWidth: 1, borderRadius: 24, padding: 21, gap: 12 },
  heroTitle: { fontSize: 34, lineHeight: 40 },
  body: { fontSize: 12, lineHeight: 19 },
  heroActions: { gap: 8, alignItems: 'flex-start', marginTop: 4 },
  primaryButton: { minHeight: 47, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 17 },
  primaryButtonText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  secondaryButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 3 },
  secondaryButtonText: { fontSize: 12, fontWeight: '800' },
  loader: { paddingVertical: 22 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 21 },
  sportList: { gap: 8, paddingVertical: 3 },
  sportChip: { borderWidth: 1, borderRadius: 100, minHeight: 44, paddingHorizontal: 13, paddingVertical: 9, justifyContent: 'center' },
  sportName: { fontSize: 11, fontWeight: '800' },
  contentCard: { gap: 7 },
  contentImage: { height: 170, width: '100%', borderRadius: 14 },
  contentTitle: { fontSize: 14, fontWeight: '800' },
  meta: { fontSize: 11, lineHeight: 16 },
  stateCard: { gap: 7 },
  footer: { gap: 11, borderTopWidth: 1, paddingTop: 18, marginTop: 4 },
});
