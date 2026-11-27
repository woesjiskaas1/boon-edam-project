import Button from "../atoms/Button";

// Stap 4: bezig met importeren, en daarna het resultaat.
export default function ImportResult({ noun, finishLabel, progress, total, results, isDone, onDownloadReport, onAgain, onFinish }) {
  const succeeded = results.filter((result) => result.ok).length;
  const failed = results.filter((result) => !result.ok);
  const percentage = total === 0 ? 100 : Math.round((progress / total) * 100);

  return (
    <div className="import-step">
      <div className="content-card">
        <h2>{isDone ? "Import klaar" : "Bezig met importeren..."}</h2>
        <div className="import-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={progress}>
          <span style={{ width: `${percentage}%` }} />
        </div>
        <p className="roles-muted">{progress} van {total} verwerkt</p>

        {isDone && (
          <>
            <p className="import-result-line is-ok">{succeeded} {succeeded === 1 ? noun.one : noun.many} geïmporteerd.</p>
            {failed.length > 0 && (
              <>
                <p className="import-result-line is-error">{failed.length} niet gelukt:</p>
                <ul className="import-messages">
                  {failed.slice(0, 20).map((result) => (
                    <li key={result.line}>Rij {result.line} ({result.label}): {result.error}</li>
                  ))}
                </ul>
                {failed.length > 20 && <p className="roles-muted">en nog {failed.length - 20} meer (zie het foutrapport).</p>}
              </>
            )}
          </>
        )}
      </div>

      {isDone && (
        <div className="form-actions">
          {failed.length > 0 && (
            <Button variant="secondary" onClick={onDownloadReport}>Foutrapport downloaden</Button>
          )}
          {onAgain && <Button variant="secondary" onClick={onAgain}>Nog een bestand</Button>}
          <Button variant="primary" onClick={onFinish}>{finishLabel}</Button>
        </div>
      )}
    </div>
  );
}
