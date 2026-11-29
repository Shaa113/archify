import type { ArchitectureComponentType } from "../../types"

export interface ArchitectureStarter {
  title: string
  description: string
  objectives: string[]
  functionalRequirements: string[]
  nonFunctionalRequirements: string[]
  workload: string
  nodes: {
    id: string
    type: "archify"
    position: { x: number; y: number }
    data: {
      label: string
      type: ArchitectureComponentType
      summary: string
      color: string
    }
  }[]
  edges: { id: string; source: string; target: string }[]
}

export interface SystemDesignProblem extends ArchitectureStarter {
  id: string
  category: string
  difficulty: "Easy" | "Medium" | "Hard"
}