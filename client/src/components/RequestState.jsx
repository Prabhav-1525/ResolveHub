export default function RequestState({ error, retry }) {
  if (!error) return <p className="empty" role="status">Loading...</p>
  return <div className="empty" role="alert">
    <p>{error}</p>
    <button className="secondary" onClick={retry}>Try again</button>
  </div>
}
