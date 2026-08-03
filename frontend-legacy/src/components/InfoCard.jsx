function InfoCard({ title, value }) {
  return (
    <div className="info-card">
      <p className="info-title">{title}</p>
      <h4>{value}</h4>
    </div>
  );
}

export default InfoCard;