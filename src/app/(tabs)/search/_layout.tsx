import { useTranslation } from 'react-i18next';

import { TabStack } from '@/components/TabStack';

export default function SearchLayout() {
  const { t } = useTranslation();
  return <TabStack title={t('tabs.search')} />;
}
