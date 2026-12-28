import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  BottomSheet,
  Button,
  Card,
  ErrorState,
  ListRow,
  Screen,
  Skeleton,
  TextField,
  useToast,
} from '@/components/ui';
import {
  fetchPoliciesRequest,
  PolicyRecord,
  updatePolicyRequest,
} from '@/services/managementService';
import { useTheme } from '@/theme/ThemeProvider';
import { NormalizedApiError } from '@/types';

export function PoliciesScreen() {
  const { spacing } = useTheme();
  const { showToast } = useToast();

  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<PolicyRecord | null>(null);
  const [numVal, setNumVal] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchPoliciesRequest()
      .then((data) => {
        if (active) {
          setPolicies(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          const apiErr = err as NormalizedApiError;
          setError(apiErr.message || 'Failed to load policies.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveNumber = async () => {
    if (!editing) return;
    const parsed = Number(numVal);
    if (!Number.isInteger(parsed) || parsed < 0) {
      showToast({ message: 'Enter a valid non-negative integer.', tone: 'error' });
      return;
    }
    setSaving(true);
    try {
      const updated = await updatePolicyRequest(editing.key, parsed);
      setPolicies((prev) => prev.map((p) => (p.key === updated.key ? updated : p)));
      setEditing(null);
      showToast({ message: `Updated ${updated.key}`, tone: 'success' });
    } catch (err) {
      const apiErr = err as NormalizedApiError;
      showToast({ message: apiErr.message || 'Update failed.', tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBool = async (p: PolicyRecord) => {
    if (typeof p.value !== 'boolean') return;
    try {
      const updated = await updatePolicyRequest(p.key, !p.value);
      setPolicies((prev) => prev.map((item) => (item.key === updated.key ? updated : item)));
      showToast({ message: `Updated ${updated.key}`, tone: 'success' });
    } catch (err) {
      const apiErr = err as NormalizedApiError;
      showToast({ message: apiErr.message || 'Update failed.', tone: 'error' });
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Governance Policies</AppText>
          <AppText variant="body" tone="secondary">
            Tap any policy to adjust thresholds (changes are audit-logged)
          </AppText>
        </View>

        {error ? <ErrorState message={error} /> : null}

        {loading ? (
          <View style={{ gap: spacing.sm }}>
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : (
          <Card padded={false}>
            <View style={{ paddingHorizontal: spacing.lg }}>
              {policies.map((p) => (
                <ListRow
                  key={p._id}
                  title={p.key}
                  subtitle={`Updated ${new Date(p.updatedAt).toLocaleDateString()}`}
                  right={
                    <View style={styles.right}>
                      <Badge
                        label={
                          typeof p.value === 'boolean'
                            ? p.value
                              ? 'Enabled'
                              : 'Disabled'
                            : p.key.includes('paise') || p.key.includes('limit')
                              ? `Rs. ${(p.value / 100).toFixed(0)}`
                              : String(p.value)
                        }
                        tone="primary"
                      />
                    </View>
                  }
                  onPress={() => {
                    if (typeof p.value === 'boolean') {
                      void handleToggleBool(p);
                    } else {
                      setEditing(p);
                      setNumVal(String(p.value));
                    }
                  }}
                />
              ))}
            </View>
          </Card>
        )}
      </View>

      <BottomSheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.key}` : 'Edit Policy'}
      >
        <View style={{ gap: spacing.md }}>
          <TextField
            label="Value (integer paise for money limits)"
            keyboardType="numeric"
            value={numVal}
            onChangeText={setNumVal}
          />
          <Button
            title="Save Policy"
            loading={saving}
            onPress={() => void handleSaveNumber()}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  right: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
