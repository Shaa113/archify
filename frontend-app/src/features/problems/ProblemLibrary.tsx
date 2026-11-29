import { useMemo, useState } from "react"
import { ArrowRight, BookOpen, Search, Workflow } from "lucide-react"
import { Badge, Button, Card, Input, PageHeader, Select } from "../../components/ui"
import { systemDesignProblems } from "./problems"
import type { SystemDesignProblem } from "./problemTypes"

const categories = [...new Set(systemDesignProblems.map((problem) => problem.category))]

export function ProblemLibrary({ onStart }: { onStart: (problem: SystemDesignProblem) => void }) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("All categories")
  const [difficulty, setDifficulty] = useState("All levels")
  const [selected, setSelected] = useState<SystemDesignProblem | null>(null)

  const filtered = useMemo(() => systemDesignProblems.filter((problem) => {
    const matchesQuery = `${problem.title} ${problem.description} ${problem.category}`.toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (category === "All categories" || problem.category === category) && (difficulty === "All levels" || problem.difficulty === difficulty)
  }), [category, difficulty, query])

  return (
    <div className="problem-library-page">
      <PageHeader eyebrow="Practice" title="System design problems" description="Choose a scenario, inspect its requirements, and continue in an editable architecture workspace." />
      <div className="problem-toolbar">
        <label className="panel-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search problems" /></label>
        <Select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option>All categories</option>
          {categories.map((value) => <option key={value}>{value}</option>)}
        </Select>
        <Select aria-label="Filter by difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
          <option>All levels</option>
          <option>Easy</option><option>Medium</option><option>Hard</option>
        </Select>
        <span>{filtered.length} problems</span>
      </div>
      <div className="problem-library-layout">
        <Card className="problem-list">
          {filtered.map((problem) => (
            <button key={problem.id} className={`problem-row ${selected?.id === problem.id ? "active" : ""}`} onClick={() => setSelected(problem)}>
              <span className="problem-icon"><BookOpen size={18} /></span>
              <span className="problem-row-copy"><strong>{problem.title}</strong><small>{problem.category}</small></span>
              <Badge tone={problem.difficulty === "Easy" ? "green" : problem.difficulty === "Hard" ? "amber" : "blue"}>{problem.difficulty}</Badge>
              <ArrowRight size={16} />
            </button>
          ))}
          {!filtered.length && <div className="empty-state"><h2>No matching problems</h2><p>Change the search or filters to see available scenarios.</p></div>}
        </Card>
        <Card className="problem-detail">
          {selected ? (
            <>
              <div className="section-heading"><div><p>{selected.category}</p><h2>{selected.title}</h2></div><Badge tone={selected.difficulty === "Easy" ? "green" : selected.difficulty === "Hard" ? "amber" : "blue"}>{selected.difficulty}</Badge></div>
              <div className="problem-detail-body">
                <p className="problem-description">{selected.description}</p>
                <h3>Learning objectives</h3>
                <ul>{selected.objectives.map((item) => <li key={item}>{item}</li>)}</ul>
                <h3>Functional requirements</h3>
                <ul>{selected.functionalRequirements.map((item) => <li key={item}>{item}</li>)}</ul>
                <h3>Non-functional requirements</h3>
                <ul>{selected.nonFunctionalRequirements.map((item) => <li key={item}>{item}</li>)}</ul>
                <h3>Workload assumption</h3>
                <p>{selected.workload}</p>
                <Button onClick={() => onStart(selected)}><Workflow size={16} />Start designing</Button>
              </div>
            </>
          ) : (
            <div className="problem-detail-empty"><BookOpen size={25} /><h2>Select a problem</h2><p>Review its requirements and workload before opening a starter design.</p></div>
          )}
        </Card>
      </div>
    </div>
  )
}