export interface ViewValue {
    type: 'ViewValue'    
    initial: number
    animateTo: (value: number) => void
}

export const createViewValue = (initial: number): ViewValue => {
    return {
        type: 'ViewValue',
        initial,
        animateTo: (value: number) => {
            
        }
    }
}