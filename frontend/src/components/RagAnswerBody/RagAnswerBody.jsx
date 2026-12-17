import styles from './RagAnswerBody.module.css';

export default function RagAnswerBody({ answer, citations = [] }) {
  return (
    <div className={styles.answer}>
      <p className={styles.answer__text}>{answer}</p>

      {citations.length > 0 ? (
        <div className={styles.answer__citations}>
          <p className={styles.answer__label}>Sources</p>
          <ul className={styles.answer__list}>
            {citations.map((citation, index) => {
              const isObject = citation && typeof citation === 'object';
              const chunkId = isObject ? citation.chunkId : citation;
              const page = isObject ? citation.pageStart : null;
              return (
                <li key={chunkId ?? index} className={styles.answer__chip}>
                  Chunk {chunkId ?? index + 1}
                  {page ? ` · page ${page}` : ''}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className={styles.answer__none}>No source passages were cited.</p>
      )}
    </div>
  );
}
