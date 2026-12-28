import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  ErrorState,
  ListRow,
  PasswordField,
  Screen,
  SegmentedControl,
  Skeleton,
  TextField,
  useToast,
} from '@/components/ui';
import {
  createUserRequest,
  fetchUsersRequest,
  updateUserRequest,
} from '@/services/managementService';
import { useTheme } from '@/theme/ThemeProvider';
import { NormalizedApiError, User, UserRole } from '@/types';

export function UsersManagementScreen() {
  const { spacing } = useTheme();
  const { showToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchUsersRequest()
      .then((data) => {
        if (active) {
          setUsers(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          const apiErr = err as NormalizedApiError;
          setError(apiErr.message || 'Failed to load users.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async () => {
    setSaving(true);
    try {
      const created = await createUserRequest({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
      });
      setUsers((prev) => [created, ...prev]);
      setCreateOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      showToast({ message: `Created ${created.role} account`, tone: 'success' });
    } catch (err) {
      const apiErr = err as NormalizedApiError;
      showToast({ message: apiErr.message || 'Failed to create user.', tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: User) => {
    try {
      const updated = await updateUserRequest(u.id, { isActive: !u.isActive });
      setUsers((prev) => prev.map((item) => (item.id === u.id ? updated : item)));
      showToast({
        message: `${updated.name} is now ${updated.isActive ? 'active' : 'disabled'}`,
        tone: 'info',
      });
    } catch (err) {
      const apiErr = err as NormalizedApiError;
      showToast({ message: apiErr.message || 'Action blocked.', tone: 'error' });
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <AppText variant="title">Team & Users</AppText>
            <AppText variant="body" tone="secondary">
              Manage staff, manager, and customer accounts
            </AppText>
          </View>
          <Button
            title="Add User"
            fullWidth={false}
            onPress={() => setCreateOpen(true)}
          />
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
              {users.map((u) => (
                <ListRow
                  key={u.id}
                  title={u.name}
                  subtitle={`${u.email} • ${u.role}`}
                  left={<Avatar name={u.name} size={38} />}
                  right={
                    <Badge
                      label={u.isActive ? 'Active' : 'Disabled'}
                      tone={u.isActive ? 'success' : 'danger'}
                    />
                  }
                  onPress={() => void toggleActive(u)}
                />
              ))}
            </View>
          </Card>
        )}
      </View>

      <BottomSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Team Account"
      >
        <View style={{ gap: spacing.md }}>
          <TextField label="Full Name" value={name} onChangeText={setName} />
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextField
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <PasswordField label="Password" value={password} onChangeText={setPassword} />
          <SegmentedControl<UserRole>
            value={role}
            onChange={setRole}
            options={[
              { label: 'Staff', value: 'staff' },
              { label: 'Manager', value: 'manager' },
              { label: 'Owner', value: 'owner' },
            ]}
          />
          <Button
            title="Create Account"
            loading={saving}
            onPress={() => void handleCreate()}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
