import { useTranslation } from 'react-i18next';

import { TabStack } from '@/components/TabStack';

export default function NearbyLayout() {
  const { t } = useTranslation();
  return <TabStack title={t('nearby.title')} />;
}
