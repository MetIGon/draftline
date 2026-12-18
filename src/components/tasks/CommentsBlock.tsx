import { useState, type FormEvent } from 'react';
import { MessageSquare, Pencil, Send, Trash2 } from 'lucide-react';
import type { Comment, Task } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { canManageComment, canViewTask } from '../../lib/access';
import { formatDateTime, timeAgo } from '../../lib/dates';
import { ROLE_LABELS } from '../../lib/labels';
import { Avatar } from '../Avatar';

export function CommentsBlock({ task }: { task: Task }) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const comments = useAppStore((s) => s.comments);
  const addComment = useAppStore((s) => s.addComment);
  const editComment = useAppStore((s) => s.editComment);
  const deleteComment = useAppStore((s) => s.deleteComment);

  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const canWrite = canViewTask({ users, projects, tasks }, me, task);
  const list = comments
    .filter((c) => c.taskId === task.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const res = addComment(task.id, text);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setText('');
  };

  const startEdit = (c: Comment) => {
    setEditingId(c.id);
    setEditText(c.text);
  };

  const saveEdit = (id: string) => {
    if (!editText.trim()) {
      toast.error('Текст комментария не может быть пустым');
      return;
    }
    const res = editComment(id, editText);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setEditingId(null);
    setEditText('');
  };

  const remove = (c: Comment) => {
    if (!window.confirm('Удалить комментарий?')) return;
    const res = deleteComment(c.id);
    if (!res.ok) toast.error(res.error);
    else toast.success('Комментарий удалён');
  };

  return (
    <section className="card p-4 sm:p-6">
      <h2 className="section-title mb-3 flex items-center gap-2">
        <MessageSquare className="h-5 w-5 text-blueprint dark:text-blueprint-300" />
        Комментарии
        <span className="badge bg-graphite-100 text-graphite-600 dark:bg-graphite-700 dark:text-graphite-300">{list.length}</span>
      </h2>

      {list.length === 0 ? (
        <p className="rounded-lg bg-white px-3 py-3 text-sm text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
          Комментариев пока нет. Задайте вопрос или зафиксируйте статус по этапу.
        </p>
      ) : (
        <ul className="space-y-3">
          {list.map((c) => {
            const author = users.find((u) => u.id === c.authorId);
            const canManage = canManageComment(me, c);
            const isEditing = editingId === c.id;
            return (
              <li key={c.id} className="rounded-lg border border-line/80 bg-white p-3 dark:border-graphite-700 dark:bg-night/40">
                <div className="flex items-start gap-2.5">
                  <Avatar user={author} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold">{author?.name ?? 'Пользователь'}</span>
                      <span className="text-xs text-graphite-500 dark:text-graphite-400">
                        {author ? ROLE_LABELS[author.role] : ''}
                      </span>
                      <span
                        className="text-xs text-graphite-400 dark:text-graphite-500"
                        title={formatDateTime(c.createdAt)}
                      >
                        {formatDateTime(c.createdAt)} · {timeAgo(c.createdAt)}
                      </span>
                      {c.updatedAt && <span className="text-xs italic text-graphite-400">изменён</span>}
                    </div>

                    {isEditing ? (
                      <div className="mt-2">
                        <textarea
                          className="input min-h-[80px]"
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          aria-label="Редактируемый комментарий"
                        />
                        <div className="mt-2 flex gap-2">
                          <button type="button" className="btn-primary px-3 py-1.5 text-xs" onClick={() => saveEdit(c.id)}>
                            Сохранить
                          </button>
                          <button
                            type="button"
                            className="btn-secondary px-3 py-1.5 text-xs"
                            onClick={() => {
                              setEditingId(null);
                              setEditText('');
                            }}
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-graphite dark:text-graphite-200">
                        {c.text}
                      </p>
                    )}
                  </div>
                  {canManage && !isEditing && (
                    <div className="flex shrink-0 gap-0.5">
                      <button
                        type="button"
                        onClick={() => startEdit(c)}
                        className="rounded-md p-1.5 text-graphite-400 transition hover:bg-blueprint-light hover:text-blueprint dark:hover:bg-graphite-700 dark:hover:text-blueprint-300"
                        title="Редактировать комментарий"
                        aria-label="Редактировать комментарий"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(c)}
                        className="rounded-md p-1.5 text-graphite-400 transition hover:bg-amber-light hover:text-amber-dark dark:hover:bg-amber/15 dark:hover:text-amber-300"
                        title="Удалить комментарий"
                        aria-label="Удалить комментарий"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canWrite && (
        <form onSubmit={submit} className="mt-4 border-t border-line/70 pt-4 dark:border-graphite-700/60">
          <label className="label" htmlFor="comment-text">
            Новый комментарий
          </label>
          <textarea
            id="comment-text"
            className="input min-h-[84px]"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Напишите комментарий к этапу…"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-graphite-400 dark:text-graphite-500">
              Свои комментарии можно редактировать и удалять; администратор — любые.
            </span>
            <button type="submit" className="btn-primary shrink-0" disabled={!text.trim()}>
              <Send className="h-4 w-4" />
              Отправить
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
