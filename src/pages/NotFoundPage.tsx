import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';

export function NotFoundPage() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader title="Страница не найдена" />
      <div className="card">
        <EmptyState
          icon={Compass}
          title="Ошибка 404"
          text={`По адресу «${location.pathname}» ничего нет: возможно, ссылка устарела или в адресе опечатка. Вернитесь на главную или откройте раздел «Объекты» в меню.`}
          action={
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" />
                Назад
              </button>
              <Link to="/" className="btn-primary">
                <Home className="h-4 w-4" />
                На главную
              </Link>
            </div>
          }
        />
      </div>
    </div>
  );
}
