export function GitStatusBadge({ gitBranch = '', commitHash = '', pushedToGit = false, compact = false }) {
  const shortSha = commitHash ? commitHash.slice(0, 7) : '';

  if (pushedToGit && gitBranch) {
    return (
      <span
        className="inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200"
        title={`Branch: ${gitBranch}${shortSha ? ` @ ${shortSha}` : ''} (pushed to Git)`}
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
        <span className="truncate font-mono">
          {compact ? 'Pushed' : `${gitBranch}${shortSha ? ` @ ${shortSha}` : ''}`}
        </span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex max-w-full items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200"
      title={
        gitBranch
          ? `Branch "${gitBranch}" is not marked as pushed to Git`
          : 'Git branch and push status not recorded'
      }
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
      <span className="truncate">
        {gitBranch ? (compact ? 'Not pushed' : `Unpushed · ${gitBranch}`) : 'Git unverified'}
      </span>
    </span>
  );
}
