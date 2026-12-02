import { useTranslation } from 'react-i18next';

import { TabStack } from '@/components/TabStack';

export default function MoreLayout() {
  const { t } = useTranslation();
  return <TabStack title={t('tabs.more')} />;
}
