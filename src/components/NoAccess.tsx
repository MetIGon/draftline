import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { EmptyState } from './EmptyState';

/** Заглушка для разделов, недоступных роли пользователя */
export function NoAccess({
  title = 'Раздел недоступен',
  text = 'Этот раздел недоступен для вашей роли. Если доступ нужен по работе, обратитесь к администратору.',
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div>
      <PageHeader title={title} />
      <div className="card">
        <EmptyState
          icon={ShieldX}
          title="Недостаточно прав"
          text={text}
          action={
            <Link to="/" className="btn-primary">
              На главную
            </Link>
          }
        />
      </div>
    </div>
  );
}
