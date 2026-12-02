import { combineReducers, configureStore } from '@reduxjs/toolkit';
import treeReducer from '../features/tree/treeSlice';
import ornamentReducer from '../features/ornaments/ornamentSlice';
import topperReducer from '../features/topper/topperSlice';
import environmentReducer from '../features/environment/environmentSlice';
import configuratorReducer from '../features/configurator/configuratorSlice';
import savedTreesReducer from '../features/savedTrees/savedTreesSlice';
import wishesReducer from '../features/wishes/wishesSlice';
import authReducer from '../features/auth/authSlice';
import personalTreesReducer from '../features/personalTrees/personalTreesSlice';
import { withPersonalHistory } from '../features/history/personalHistory';

const appReducer = combineReducers({
  tree: treeReducer,
  ornaments: ornamentReducer,
  topper: topperReducer,
  environment: environmentReducer,
  configurator: configuratorReducer,
  savedTrees: savedTreesReducer,
  wishes: wishesReducer,
  auth: authReducer,
  personalTrees: personalTreesReducer,
});

export const store = configureStore({
  reducer: withPersonalHistory(appReducer),
});
