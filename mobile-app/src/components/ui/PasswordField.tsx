import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './IconButton';
import { TextField, TextFieldProps } from './TextField';

export type PasswordFieldProps = Omit<TextFieldProps, 'secureTextEntry' | 'rightElement'>;

export function PasswordField(props: PasswordFieldProps) {
  const { colors, iconSizes } = useTheme();
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...props}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      rightElement={
        <IconButton
          testID={props.testID ? `${props.testID}-toggle` : 'password-toggle'}
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          onPress={() => setVisible((prev) => !prev)}
          icon={
            <Ionicons
              name={visible ? 'eye-off-outline' : 'eye-outline'}
              size={iconSizes.md}
              color={colors.textSecondary}
            />
          }
        />
      }
    />
  );
}
