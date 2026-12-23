import { useMemo } from 'react';
import { AbilityProvider } from '@casl/react';
import { useSelector } from 'react-redux';
import { createAbilityFromRules } from './defineAbility';

export function AppAbilityProvider({ rules: rulesOverride, children }) {
  const storeRules = useSelector((state) => state.auth?.rules);

  const ability = useMemo(
    () => createAbilityFromRules(rulesOverride ?? storeRules ?? []),
    [rulesOverride, storeRules]
  );

  return <AbilityProvider value={ability}>{children}</AbilityProvider>;
}
