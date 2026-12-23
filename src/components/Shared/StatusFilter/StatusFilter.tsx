import React from 'react';
import { useTranslation } from 'react-i18next';

import StatusFilterOption, { StatusFilterOptionProps } from './StatusFilterOption';
import { Select } from '../../Ui/Select';

interface StatusFilterProps {
  column: {
    filterValue?: string;
    setFilter?: (value?: string) => void;
  };
}

const options: Pick<StatusFilterOptionProps, 'value' | 'iconName' | 'color' | 'labelKey'>[] = [
  { value: 'all', iconName: 'filter', color: 'gray', labelKey: 'common.all' },
  {
    value: 'true',
    iconName: 'sys-enter-2',
    color: 'green',
    labelKey: 'common.ok',
  },
  {
    value: 'false',
    iconName: 'sys-cancel-2',
    color: 'red',
    labelKey: 'common.notOk',
  },
];

const StatusFilter: React.FC<StatusFilterProps> = ({ column }) => {
  const { t } = useTranslation();

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.options[e.target.selectedIndex].dataset.value;
    column.setFilter?.(value === 'all' ? undefined : value);
  };

  return (
    <Select onChange={handleChange}>
      {options.map((option) => (
        <StatusFilterOption
          key={option.value}
          {...option}
          t={t}
          isSelected={column.filterValue === option.value || (option.value === 'all' && !column.filterValue)}
        />
      ))}
    </Select>
  );
};

export default StatusFilter;
