import { Link } from 'react-router'
import { Compass } from 'lucide-react'
import { useI18n } from '@/i18n'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/EmptyState'

export default function NotFoundPage() {
  const { t } = useI18n()
  return (
    <EmptyState icon={Compass} title={t('notFound.title')} text={t('notFound.text')}>
      <Button asChild>
        <Link to="/overview">{t('nav.overview')}</Link>
      </Button>
    </EmptyState>
  )
}
