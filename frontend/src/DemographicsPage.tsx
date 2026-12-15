import WealthChart from './WealthChart'

export default function DemographicsPage() {
  return (
    <section>
      <h2>Demographics</h2>
      <p className="subtitle">
        How household wealth is divided across the U.S. population.
      </p>
      <h3>Division of wealth, 1989–present</h3>
      <WealthChart />
    </section>
  )
}
