import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import PageHeader from '../components/PageHeader';
import PressableScale from '../components/PressableScale';
import { COLORS, RADIUS, SHADOWS } from '../config';
import { useAuth } from '../context/AuthContext';

const monthKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date()).slice(0, 7);
const money = value => `${Number(value || 0).toLocaleString('uz-UZ')} so‘m`;

export default function ScientificScreen() {
  const { logout } = useAuth();
  const [month] = useState(monthKey());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true); else setLoading(true);
    try { const response = await api.get('/scientific/report', { params: { month } }); setRows(response.data.rows || []); setError(''); }
    catch (e) { setError(e.response?.data?.message || 'Ilmiy hisobotni yuklab bo‘lmadi'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [month]);
  useEffect(() => { load(); }, [load]);
  const render = ({ item }) => {
    const salary = item.finalized || item;
    return <View style={styles.card}>
      <View style={styles.cardTop}><View style={styles.avatar}><Text style={styles.avatarText}>{item.fullName?.slice(0, 1) || '?'}</Text></View><View style={styles.person}><Text style={styles.name}>{item.fullName}</Text><Text style={styles.muted}>{salary.positionLabel || 'Lavozim belgilanmagan'} · {item.department}</Text></View><Ionicons name="chevron-forward" size={18} color={COLORS.gray} /></View>
      <View style={styles.metrics}><View><Text style={styles.metricLabel}>Bazaviy</Text><Text style={styles.metric}>{money(salary.baseSalary)}</Text></View><View><Text style={styles.metricLabel}>Ustama</Text><Text style={[styles.metric, { color: COLORS.green }]}>+{salary.bonusPercent || 0}%</Text></View><View><Text style={styles.metricLabel}>Yakuniy</Text><Text style={styles.metric}>{money(salary.totalSalary)}</Text></View></View>
      <Text style={styles.footer}>{item.works?.length || 0} ta ish · {item.monthlyHours || 0} soat oyiga · {item.finalized ? 'Yakunlangan' : 'Hisoblanmoqda'}</Text>
    </View>;
  };
  return <View style={styles.flex}><PageHeader icon="flask-outline" eyebrow="ILMIY BO‘LIM" title="Oylik ilmiy hisoblar" subtitle={`${month} · tasdiqlangan ishlar va ustamalar`} right={<PressableScale onPress={logout}><Ionicons name="log-out-outline" size={22} color={COLORS.white} /></PressableScale>} />{loading ? <ActivityIndicator style={styles.loader} color={COLORS.primary} size="large" /> : <FlatList data={rows} keyExtractor={item => String(item.id)} renderItem={render} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={COLORS.primary} />} contentContainerStyle={styles.list} ListHeaderComponent={<>{error ? <Text style={styles.error}>{error}</Text> : null}<Text style={styles.heading}>{rows.length} ta xodim · {money(rows.reduce((sum, item) => sum + Number((item.finalized || item).totalSalary || 0), 0))}</Text></>} ListEmptyComponent={<Text style={styles.empty}>Hisobot uchun ma’lumot topilmadi.</Text>} />}</View>;
}

const styles = StyleSheet.create({ flex: { flex: 1, backgroundColor: COLORS.bg }, list: { padding: 16, paddingBottom: 110 }, loader: { flex: 1 }, heading: { color: COLORS.text, fontSize: 17, fontWeight: '800', marginBottom: 14 }, card: { backgroundColor: COLORS.card, borderRadius: RADIUS.lg, padding: 16, marginBottom: 12, ...SHADOWS.card }, cardTop: { flexDirection: 'row', alignItems: 'center' }, avatar: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#e0eaff', alignItems: 'center', justifyContent: 'center' }, avatarText: { color: COLORS.primary, fontWeight: '800', fontSize: 18 }, person: { flex: 1, marginHorizontal: 12 }, name: { color: COLORS.text, fontWeight: '800', fontSize: 14 }, muted: { color: COLORS.muted, fontSize: 11, marginTop: 4 }, metrics: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.border, paddingVertical: 13, marginTop: 14 }, metricLabel: { color: COLORS.muted, fontSize: 10 }, metric: { color: COLORS.text, fontWeight: '800', fontSize: 13, marginTop: 4 }, footer: { color: COLORS.muted, fontSize: 11, marginTop: 12 }, error: { color: COLORS.red, backgroundColor: COLORS.redBg, padding: 12, borderRadius: RADIUS.sm, marginBottom: 12 }, empty: { textAlign: 'center', color: COLORS.muted, padding: 30 } });
